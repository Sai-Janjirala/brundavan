/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_API_BASE_URL?: string;
  readonly VITE_BRAND_NAME?: string;
  readonly VITE_WHATSAPP_NUMBER?: string;
  readonly VITE_STORE_PHONE?: string;
  readonly VITE_STORE_EMAIL?: string;
  readonly VITE_STORE_ADDRESS?: string;
  readonly VITE_GOOGLE_CLIENT_ID?: string;
  readonly VITE_RAZORPAY_KEY_ID?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
