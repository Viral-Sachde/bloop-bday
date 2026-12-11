import Clipboard from '@react-native-clipboard/clipboard';
import TextRecognition from '@react-native-ml-kit/text-recognition';
import { ParsedPerson } from '../lib/importers';
import { parseScreenshot } from '../lib/screenshot';
import { saveBase64Image } from './native';

/**
 * Reads birthdays out of screenshots, on the phone (Google ML Kit, no upload).
 * Throws only if nothing could be read at all.
 */
export async function readScreenshots(uris: string[], now: Date = new Date()): Promise<ParsedPerson[]> {
  const out: ParsedPerson[] = [];
  let failures = 0;
  for (const uri of uris) {
    try {
      const result = await TextRecognition.recognize(uri);
      out.push(...parseScreenshot(result, now));
    } catch {
      failures += 1;
    }
  }
  if (failures === uris.length && uris.length > 0) throw new Error('could not read the screenshots');
  return out;
}

/** A screenshot sitting on the clipboard (copy from the screenshot preview), saved as a file. */
export async function clipboardScreenshot(): Promise<string | null> {
  try {
    if (!(await Clipboard.hasImage())) return null;
    const data = await Clipboard.getImage();
    return data ? await saveBase64Image(data) : null;
  } catch {
    return null;
  }
}
