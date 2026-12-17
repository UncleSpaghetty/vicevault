/// <reference types="vite/client" />
/// <reference types="vite-plugin-pwa/client" />

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

interface Window {
  __vicevaultInstallPrompt?: BeforeInstallPromptEvent;
}

declare module '@phosphor-icons/web/regular';
declare module '@phosphor-icons/web/bold';
declare module '@phosphor-icons/web/fill';
