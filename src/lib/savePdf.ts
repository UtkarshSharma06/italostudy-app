import type { jsPDF } from 'jspdf';
import { IS_NATIVE_APP } from '@/lib/nativeApp';

/** Browsers download the PDF. The app's WebView can't, so there it opens the share sheet. */
export async function savePdf(doc: jsPDF, fileName: string) {
    if (!IS_NATIVE_APP) {
        doc.save(fileName);
        return;
    }

    const { Filesystem, Directory } = await import('@capacitor/filesystem');
    const { Share } = await import('@capacitor/share');
    const data = doc.output('datauristring').split('base64,')[1];
    const { uri } = await Filesystem.writeFile({ path: fileName, data, directory: Directory.Cache });
    try {
        await Share.share({ title: fileName, files: [uri] });
    } catch {
        // The student closed the share sheet.
    }
}
