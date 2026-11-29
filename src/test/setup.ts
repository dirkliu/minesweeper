import '@testing-library/jest-dom/vitest'

// jsdom 26 尚未实现 PointerEvent；测试中需要 pointerType 来区分触屏与鼠标。
if (typeof window !== 'undefined' && typeof window.PointerEvent === 'undefined') {
  class PointerEventPolyfill extends MouseEvent {
    readonly pointerType: string
    readonly pointerId: number

    constructor(type: string, params: PointerEventInit = {}) {
      super(type, params)
      this.pointerType = params.pointerType ?? ''
      this.pointerId = params.pointerId ?? 1
    }
  }
  window.PointerEvent = PointerEventPolyfill as unknown as typeof PointerEvent
}
