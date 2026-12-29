declare module 'qrcode/lib/browser.js' {
  export function create(text: string, opts?: any): any;
  export function toString(text: string, opts?: any, cb?: (err: any, svg: string) => void): any;
  export function toCanvas(canvas: any, text: string, opts?: any, cb?: (err: any) => void): any;
  export function toDataURL(text: string, opts?: any, cb?: (err: any, url: string) => void): any;
  const QRCode: {
    create: typeof create;
    toString: typeof toString;
    toCanvas: typeof toCanvas;
    toDataURL: typeof toDataURL;
  };
  export default QRCode;
}