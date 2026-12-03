declare module "@kit-data-manager/pid-component/dist/collection/utils/utils.js" {
  /** Subset of the pid-component renderer registry that FAIR-DOscope relies on. */
  export const renderers: Array<{
    priority: number;
    key: string;
    constructor: new (value: string) => { quickCheck(): boolean };
    autoDiscoverableByDefault: boolean;
  }>;
}
