import React, {useState} from 'react';
import {Download, Share, X} from 'lucide-react';
import {usePWAInstall} from '../hooks/usePWAInstall';

export const PWAInstallButton: React.FC = () => {
  const {isInstallable, isInstalled, isIOS, install} = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={install}
        className="inline-flex min-h-[40px] items-center gap-2 rounded-lg border border-[#c69f5d]/40 bg-[#c69f5d]/15 px-3.5 py-2 text-xs font-medium text-[#f4ede4] transition-colors hover:bg-[#c69f5d]/25 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#c69f5d] whitespace-nowrap shrink-0 cursor-pointer"
      >
        <Download className="h-3.5 w-3.5 text-[#dfb978]" aria-hidden="true" />
        <span>Instalar App</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className="inline-flex min-h-[40px] items-center gap-2 rounded-lg border border-[#f4ede4]/15 bg-[#240b0c] px-3.5 py-2 text-xs font-medium text-[#f4ede4] transition-colors hover:border-[#c69f5d]/40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#c69f5d] whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Share className="h-3.5 w-3.5 text-[#dfb978]" aria-hidden="true" />
          <span>Instalar no iOS</span>
        </button>

        {showIOSGuide && (
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="ios-install-title"
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
            onClick={() => setShowIOSGuide(false)}
          >
            <div
              className="w-full max-w-sm rounded-2xl border border-[#f4ede4]/12 bg-[#1b0708] p-6 text-[#f4ede4] shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between gap-4">
                <h2 id="ios-install-title" className="text-base font-semibold">
                  Instalar no iPhone / iPad
                </h2>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  aria-label="Fechar instruções"
                  className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-[#b6a79b] transition-colors hover:bg-white/5 hover:text-white cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <ol className="mt-4 space-y-2.5 text-sm leading-relaxed text-[#d6c9be]">
                <li>
                  1. Toque no botão <strong className="text-white">Compartilhar</strong> na barra do
                  Safari.
                </li>
                <li>
                  2. Role para baixo e selecione{' '}
                  <strong className="text-white">Adicionar à Tela de Início</strong>.
                </li>
                <li>3. Após instalar, o aplicativo funcionará 100% sem internet.</li>
              </ol>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="mt-5 w-full min-h-[44px] rounded-xl bg-[#c69f5d] px-4 py-2.5 text-sm font-semibold text-[#180707] transition-colors hover:bg-[#d7b273] cursor-pointer"
              >
                Entendi
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};
