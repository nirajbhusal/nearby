export type SharePayload = {
  title: string;
  text?: string;
  url: string;
};

export const SHARE_EVENT = "nearby-share";

export function openShareSheet(payload: SharePayload) {
  window.dispatchEvent(new CustomEvent<SharePayload>(SHARE_EVENT, { detail: payload }));
}
