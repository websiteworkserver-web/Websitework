// Which popup is open, shared so the bars can open the popup too.
export type PopupMode = 'install' | 'steps' | 'notify' | null
const mode = ref<PopupMode>(null)

export function usePopup() {
  return mode
}
