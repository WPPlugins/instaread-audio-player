declare namespace JSX {
  interface IntrinsicElements {
    'instaread-player': React.DetailedHTMLProps<
      React.HTMLAttributes<HTMLElement> & {
        publication?: string;
        audio_url?: string;
        p_type?: string;
        color?: string;
      },
      HTMLElement
    >;
  }
}

declare module "*.svg" {
  const content: string;
  export default content;
}

