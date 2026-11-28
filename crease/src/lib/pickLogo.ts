// Let the user pick a team logo from their photos, then make it small:
// centre square crop -> 192x192 JPEG -> data URI (about 10–20 KB), so storage stays tiny.
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';

const SIZE = 192;

export type PickResult = { ok: true; uri: string } | { ok: false; error: string } | null; // null = user cancelled

export async function pickTeamLogo(): Promise<PickResult> {
  try {
    // The system photo picker needs no permission prompt on modern Android/iOS.
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'], allowsEditing: true, aspect: [1, 1], quality: 1,
    });
    if (res.canceled || !res.assets?.length) return null;
    const a = res.assets[0];

    const ctx = ImageManipulator.manipulate(a.uri);
    const side = Math.min(a.width, a.height);
    if (side > 0 && a.width !== a.height) {
      ctx.crop({ originX: (a.width - side) / 2, originY: (a.height - side) / 2, width: side, height: side });
    }
    ctx.resize({ width: SIZE, height: SIZE });
    const img = await ctx.renderAsync();
    const out = await img.saveAsync({ base64: true, compress: 0.7, format: SaveFormat.JPEG });
    if (!out.base64) return { ok: false, error: 'Could not read that image. Try another one.' };
    return { ok: true, uri: `data:image/jpeg;base64,${out.base64}` };
  } catch {
    return { ok: false, error: 'Could not open that image. Try another one.' };
  }
}

/** Only accept small image data URIs we made ourselves (never remote URLs). */
export const isLogoData = (v: unknown): v is string =>
  typeof v === 'string' && /^data:image\/(jpeg|png);base64,[A-Za-z0-9+/=]+$/.test(v) && v.length < 200_000;
