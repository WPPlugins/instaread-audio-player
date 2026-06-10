/// <reference types="vite/client" />

interface ImportMetaEnv {
    readonly VITE_API_URL: string;
    readonly VITE_WORDPRESS_EXTERNAL_API_URL: string;
}

interface ImportMeta {
    readonly env: ImportMetaEnv;
}
