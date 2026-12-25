/** Hands pictures and links over: to the apps of a phone, or to the files and the clipboard of a computer. */

const isPhone = (): boolean => window.matchMedia('(pointer: coarse)').matches;

export const canShareFiles = (): boolean => navigator.canShare?.({ files: [new File([''], 'card.jpg', { type: 'image/jpeg' })] }) ?? false;

/** A phone gives a picture to its apps; a computer keeps it as a file. */
export const sendsPictures = (): boolean => canShareFiles() && isPhone();

/** Whether the phone took it. Closing the list of apps is no error. */
const share = (data: ShareData): Promise<boolean> =>
  navigator.share(data).then(() => true, (error: unknown) => error instanceof DOMException && error.name === 'AbortError');

export const sendPicture = (picture: HTMLCanvasElement, way: 'save' | 'share', name: string, title?: string): void =>
  picture.toBlob((blob) => {
    if (!blob) return;
    const file = new File([blob], name, { type: 'image/jpeg' });
    if (way === 'share') return void share({ files: [file], title });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(file);
    link.download = name;
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 10_000);
  }, 'image/jpeg', 0.92);

/** What has become of a link: the phone has taken it, or it is copied, with the words if they belong `together`, or somebody has to copy it by hand. */
export const sendLink = async (link: string, text: string, together = false): Promise<'shared' | 'copied' | 'shown'> => {
  if (isPhone() && 'share' in navigator && (await share({ title: 'Starlight Sleigh', text, url: link }))) return 'shared';
  try {
    await navigator.clipboard.writeText(together ? `${text}\n${link}` : link);
    return 'copied';
  } catch {
    return 'shown';
  }
};
