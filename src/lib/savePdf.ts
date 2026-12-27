import type { jsPDF } from 'jspdf';
import { IS_NATIVE_APP } from '@/lib/nativeApp';

/** Opens the app's share sheet, where students save, print or send the file. Text unless `base64`. */
export async function shareFile(fileName: string, data: string, base64 = false) {
    const { Filesystem, Directory, Encoding } = await import('@capacitor/filesystem');
    const { Share } = await import('@capacitor/share');
    const { uri } = await Filesystem.writeFile({
        path: fileName, data, directory: Directory.Cache, ...(base64 ? {} : { encoding: Encoding.UTF8 }),
    });
    try {
        await Share.share({ title: fileName, files: [uri] });
    } catch {
        // The student closed the share sheet.
    }
}

/** Browsers download the PDF. The app's WebView can't, so there it opens the share sheet. */
export async function savePdf(doc: jsPDF, fileName: string) {
    if (!IS_NATIVE_APP) {
        doc.save(fileName);
        return;
    }
    await shareFile(fileName, doc.output('datauristring').split('base64,')[1], true);
}
