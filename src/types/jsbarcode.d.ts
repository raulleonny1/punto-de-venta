declare module "jsbarcode" {
  interface JsBarcodeOptions {
    format?: string;
    width?: number;
    height?: number;
    displayValue?: boolean;
    margin?: number;
    background?: string;
    lineColor?: string;
  }

  export default function JsBarcode(
    element: string | HTMLElement | SVGSVGElement,
    data: string,
    options?: JsBarcodeOptions,
  ): void;
}
