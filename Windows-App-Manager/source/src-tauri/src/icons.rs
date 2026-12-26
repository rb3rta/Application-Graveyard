//! The apps' own icons, as PNG files.

use windows::Win32::Graphics::Gdi::{BI_RGB, BITMAP, BITMAPINFO, BITMAPINFOHEADER, DIB_RGB_COLORS, DeleteObject, GetDC, GetDIBits, GetObjectW, HBITMAP, ReleaseDC};
use windows::Win32::System::Com::{COINIT_APARTMENTTHREADED, CoInitializeEx};
use windows::Win32::UI::Shell::{IShellItemImageFactory, SHCreateItemFromParsingName, SHDefExtractIconW, SIIGBF_ICONONLY};
use windows::Win32::UI::WindowsAndMessaging::{DestroyIcon, GetIconInfo, HICON, ICONINFO};
use windows::Win32::Foundation::SIZE;
use windows::core::HSTRING;

use crate::apps;

const SIZE_PX: i32 = 64;

pub fn png_of(id: &str) -> Option<Vec<u8>> {
    match apps::store_name(id) {
        Some(name) => store_icon(name),
        None => {
            let (file, index) = apps::icon_of(id)?;
            file_icon(&HSTRING::from(file.as_path()), index)
        }
    }
}

fn file_icon(file: &HSTRING, index: i32) -> Option<Vec<u8>> {
    let mut icon = HICON::default();
    let mut info = ICONINFO::default();
    unsafe {
        // Answers S_FALSE, which isn't an error, when there is no such icon.
        SHDefExtractIconW(file, index, 0, Some(&mut icon), None, SIZE_PX as u32).ok().ok()?;
        if icon.is_invalid() {
            return None;
        }
        let ok = GetIconInfo(icon, &mut info).is_ok();
        let _ = DestroyIcon(icon);
        if !ok {
            return None;
        }
    }
    let picture = pixels(info.hbmColor).map(|(w, h, mut px)| {
        // Old icons have a mask instead of see-through colours: white is see-through.
        if px.as_chunks::<4>().0.iter().all(|p| p[3] == 0) {
            let mask = pixels(info.hbmMask).filter(|m| (m.0, m.1) == (w, h));
            for (i, p) in px.as_chunks_mut::<4>().0.iter_mut().enumerate() {
                p[3] = if mask.as_ref().is_some_and(|m| m.2[i * 4] != 0) { 0 } else { 255 };
            }
        }
        (w, h, px)
    });
    unsafe {
        let _ = DeleteObject(info.hbmColor.into());
        let _ = DeleteObject(info.hbmMask.into());
    }
    encode(picture?)
}

fn store_icon(full_name: &str) -> Option<Vec<u8>> {
    let entry = apps::package(full_name)?.GetAppListEntries().ok()?.into_iter().next()?;
    let path = HSTRING::from(format!(r"shell:AppsFolder\{}", entry.AppUserModelId().ok()?));
    let bitmap = unsafe {
        // Left on for the thread, which is one of a pool.
        let _ = CoInitializeEx(None, COINIT_APARTMENTTHREADED);
        let item: IShellItemImageFactory = SHCreateItemFromParsingName(&path, None).ok()?;
        item.GetImage(SIZE { cx: SIZE_PX, cy: SIZE_PX }, SIIGBF_ICONONLY).ok()?
    };
    let picture = pixels(bitmap).map(|(w, h, mut px)| {
        // These colours are already multiplied by how solid they are; PNG wants them plain.
        for p in px.as_chunks_mut::<4>().0.iter_mut().filter(|p| p[3] != 0) {
            let a = u32::from(p[3]);
            p[..3].iter_mut().for_each(|c| *c = (u32::from(*c) * 255 / a).min(255) as u8);
        }
        (w, h, px)
    });
    unsafe {
        let _ = DeleteObject(bitmap.into());
    }
    encode(picture?)
}

type Picture = (u32, u32, Vec<u8>);

/// A bitmap's pixels as RGBA, from the top left.
fn pixels(bitmap: HBITMAP) -> Option<Picture> {
    let mut b = BITMAP::default();
    if unsafe { GetObjectW(bitmap.into(), size_of::<BITMAP>() as i32, Some((&raw mut b).cast())) } == 0 {
        return None;
    }
    let (w, h) = (b.bmWidth, b.bmHeight);
    let mut info = BITMAPINFO {
        bmiHeader: BITMAPINFOHEADER { biSize: size_of::<BITMAPINFOHEADER>() as u32, biWidth: w, biHeight: -h, biPlanes: 1, biBitCount: 32, biCompression: BI_RGB.0, ..Default::default() },
        ..Default::default()
    };
    let mut px = vec![0u8; (w * h * 4) as usize];
    let lines = unsafe {
        let dc = GetDC(None);
        let n = GetDIBits(dc, bitmap, 0, h as u32, Some(px.as_mut_ptr().cast()), &mut info, DIB_RGB_COLORS);
        ReleaseDC(None, dc);
        n
    };
    px.as_chunks_mut::<4>().0.iter_mut().for_each(|p| p.swap(0, 2));
    (lines == h).then_some((w as u32, h as u32, px))
}

fn encode((w, h, px): Picture) -> Option<Vec<u8>> {
    let mut out = Vec::new();
    let mut e = png::Encoder::new(&mut out, w, h);
    e.set_color(png::ColorType::Rgba);
    e.set_depth(png::BitDepth::Eight);
    e.write_header().ok()?.write_image_data(&px).ok()?;
    Some(out)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn reads_an_icon_from_a_program() {
        let file = std::env::var("SystemRoot").unwrap() + r"\explorer.exe";
        let png = file_icon(&HSTRING::from(file), 0).unwrap();
        assert!(png.starts_with(b"\x89PNG"));
        assert!(file_icon(&HSTRING::from(r"C:\not there.exe"), 0).is_none());
    }

    /// Reads the real icons of this PC; changes nothing.
    #[test]
    fn finds_this_pcs_icons() {
        let all = apps::list().apps;
        let missing: Vec<_> = all.iter().filter(|a| png_of(&a.id).is_none()).map(|a| &a.name).collect();
        println!("{} of {} without an icon: {missing:?}", missing.len(), all.len());
        assert!(missing.len() < all.len());
    }
}
