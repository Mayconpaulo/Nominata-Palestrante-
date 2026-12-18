import React, {useCallback, useEffect, useRef, useState} from 'react';
import {Download, Layers, Maximize2, RotateCcw} from 'lucide-react';
import {OfflineIndicator} from './components/OfflineIndicator';
import {PresentationOverlay} from './components/PresentationOverlay';
import {PWAInstallButton} from './components/PWAInstallButton';
import {
  DEFAULT_ADJUSTMENT,
  EXPORT_DIMENSIONS,
  PREVIEW_DIMENSIONS,
  exportHighResPng,
  renderPlateToCanvas,
  type LineAdjustment,
  type PlateConfig,
} from './utils/metallicRenderer';

const STORAGE_KEY = 'bi-mec-plate-config-v1';

const DEFAULT_CONFIG: PlateConfig = {
  rank: '2º TEN',
  name: 'LUCAS MONTEIRO',
  role: '',
  adjustments: {
    rank: {...DEFAULT_ADJUSTMENT},
    name: {...DEFAULT_ADJUSTMENT},
    role: {...DEFAULT_ADJUSTMENT},
  },
};

const MILITARY_RANKS = [
  'GEN EX',
  'GEN DIV',
  'GEN BDA',
  'CEL',
  'TEN CEL',
  'MAJ',
  'CAP',
  '1º TEN',
  '2º TEN',
  'ASP OF',
  'ST',
  '1º SGT',
  '2º SGT',
  '3º SGT',
  'CB',
  'SD',
];

type LineKey = 'rank' | 'name' | 'role';

function sanitizeAdjustment(adj?: Partial<LineAdjustment>): LineAdjustment {
  return {
    size: typeof adj?.size === 'number' && Number.isFinite(adj.size) ? adj.size : 100,
    offsetY: typeof adj?.offsetY === 'number' && Number.isFinite(adj.offsetY) ? adj.offsetY : 0,
  };
}

function loadSavedConfig(): PlateConfig {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_CONFIG;
    const parsed = JSON.parse(raw) as Partial<PlateConfig>;
    return {
      rank: typeof parsed.rank === 'string' ? parsed.rank : DEFAULT_CONFIG.rank,
      name: typeof parsed.name === 'string' ? parsed.name : DEFAULT_CONFIG.name,
      role: typeof parsed.role === 'string' ? parsed.role : DEFAULT_CONFIG.role,
      adjustments: {
        rank: sanitizeAdjustment(parsed.adjustments?.rank),
        name: sanitizeAdjustment(parsed.adjustments?.name),
        role: sanitizeAdjustment(parsed.adjustments?.role),
      },
    };
  } catch {
    // Ignore storage read issues in private browsing contexts
  }
  return DEFAULT_CONFIG;
}

function saveConfig(config: PlateConfig): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(config));
  } catch {
    // Ignore storage write errors
  }
}

interface FieldSlidersProps {
  fieldKey: LineKey;
  labelPrefix: string;
  adjustment: LineAdjustment;
  onChange: (key: LineKey, field: keyof LineAdjustment, value: number) => void;
}

const FieldSliders: React.FC<FieldSlidersProps> = ({
  fieldKey,
  labelPrefix,
  adjustment,
  onChange,
}) => {
  const formattedOffset =
    adjustment.offsetY > 0 ? `+${adjustment.offsetY}` : `${adjustment.offsetY}`;

  return (
    <div className="mt-2 grid grid-cols-2 gap-3">
      <div>
        <div className="flex items-center justify-between text-xs text-[#b6a79b]">
          <label htmlFor={`${fieldKey}-size`}>Tamanho</label>
          <span className="tabular-nums text-[#e5dbd1]">{adjustment.size}%</span>
        </div>
        <input
          id={`${fieldKey}-size`}
          type="range"
          min={50}
          max={150}
          step={1}
          value={adjustment.size}
          aria-label={`Tamanho de ${labelPrefix}`}
          onChange={(e) => onChange(fieldKey, 'size', Number(e.target.value))}
          className="plate-slider"
        />
      </div>

      <div>
        <div className="flex items-center justify-between text-xs text-[#b6a79b]">
          <label htmlFor={`${fieldKey}-offset`}>Vertical</label>
          <span className="tabular-nums text-[#e5dbd1]">{formattedOffset}</span>
        </div>
        <input
          id={`${fieldKey}-offset`}
          type="range"
          min={-35}
          max={35}
          step={1}
          value={adjustment.offsetY}
          aria-label={`Posição vertical de ${labelPrefix}`}
          onChange={(e) => onChange(fieldKey, 'offsetY', Number(e.target.value))}
          className="plate-slider"
        />
      </div>
    </div>
  );
};

export default function App() {
  const [initialConfig] = useState<PlateConfig>(() => loadSavedConfig());
  const [rankInput, setRankInput] = useState(initialConfig.rank);
  const [nameInput, setNameInput] = useState(initialConfig.name);
  const [roleInput, setRoleInput] = useState(initialConfig.role);
  const [generatedConfig, setGeneratedConfig] = useState<PlateConfig>(initialConfig);
  const [isPresentationOpen, setIsPresentationOpen] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const feedbackTimerRef = useRef<number | null>(null);

  const showTemporaryFeedback = useCallback((message: string) => {
    setFeedback(message);
    if (feedbackTimerRef.current !== null) {
      window.clearTimeout(feedbackTimerRef.current);
    }
    feedbackTimerRef.current = window.setTimeout(() => {
      setFeedback(null);
    }, 2400);
  }, []);

  useEffect(() => {
    return () => {
      if (feedbackTimerRef.current !== null) {
        window.clearTimeout(feedbackTimerRef.current);
      }
    };
  }, []);

  // Re-render preview canvas whenever generatedConfig changes
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    let active = true;

    void renderPlateToCanvas(canvas, generatedConfig, PREVIEW_DIMENSIONS).catch(() => {
      if (active) {
        setErrorMessage('Erro ao renderizar a arte. Tente gerar novamente.');
      }
    });

    return () => {
      active = false;
    };
  }, [generatedConfig]);

  const handleAdjustmentChange = useCallback(
    (key: LineKey, field: keyof LineAdjustment, value: number) => {
      setGeneratedConfig((prev) => {
        const next: PlateConfig = {
          rank: rankInput.trim(),
          name: nameInput.trim(),
          role: roleInput.trim(),
          adjustments: {
            ...prev.adjustments,
            [key]: {
              ...prev.adjustments[key],
              [field]: value,
            },
          },
        };
        saveConfig(next);
        return next;
      });
    },
    [rankInput, nameInput, roleInput],
  );

  const handleGenerate = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    const nextRank = rankInput.trim();
    const nextName = nameInput.trim();
    const nextRole = roleInput.trim();

    if (!nextRank && !nextName && !nextRole) {
      setErrorMessage('Informe ao menos o posto, o nome ou a função para gerar a arte.');
      return;
    }

    const nextConfig: PlateConfig = {
      rank: nextRank,
      name: nextName,
      role: nextRole,
      adjustments: generatedConfig.adjustments,
    };

    setGeneratedConfig(nextConfig);
    saveConfig(nextConfig);
    showTemporaryFeedback('Arte atualizada');
  };

  const handleReset = () => {
    const resetConfig: PlateConfig = {
      rank: DEFAULT_CONFIG.rank,
      name: DEFAULT_CONFIG.name,
      role: DEFAULT_CONFIG.role,
      adjustments: {
        rank: {...DEFAULT_ADJUSTMENT},
        name: {...DEFAULT_ADJUSTMENT},
        role: {...DEFAULT_ADJUSTMENT},
      },
    };
    setRankInput(resetConfig.rank);
    setNameInput(resetConfig.name);
    setRoleInput(resetConfig.role);
    setGeneratedConfig(resetConfig);
    setErrorMessage(null);
    saveConfig(resetConfig);
    showTemporaryFeedback('Padrão restaurado');
  };

  const handleExportPng = async () => {
    if (isExporting) return;
    setIsExporting(true);
    setErrorMessage(null);

    try {
      await exportHighResPng(generatedConfig);
      showTemporaryFeedback('PNG 4K exportado');
    } catch {
      setErrorMessage('Não foi possível exportar o PNG. Tente novamente.');
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <div className="min-h-dvh bg-[#120405] text-[#f4ede4] flex flex-col">
      {/* Compact single-row top bar */}
      <header className="sticky top-0 z-30 border-b border-[#f4ede4]/10 bg-[#120405]/92 backdrop-blur-md">
        <div className="mx-auto flex h-14 w-full max-w-7xl items-center justify-between gap-6 px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3 min-w-0">
            <img
              src="./pwa-192x192.png"
              alt="Brasão 1º BI MEC (ES)"
              referrerPolicy="no-referrer"
              className="h-8 w-8 rounded-md object-cover shrink-0 border border-[#c69f5d]/30"
            />
            <h1 className="font-display text-lg font-semibold tracking-wide text-[#f4ede4] whitespace-nowrap truncate">
              1º BI MEC (ES)
            </h1>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <PWAInstallButton />
          </div>
        </div>
      </header>

      {/* Single-screen main workspace */}
      <main className="mx-auto flex w-full max-w-7xl flex-1 flex-col justify-center px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start lg:gap-8">
          {/* Control Panel */}
          <section
            aria-label="Dados da arte"
            className="lg:col-span-4 rounded-2xl border border-[#f4ede4]/10 bg-[#1b0708] p-5 sm:p-6"
          >
            <div className="mb-5">
              <h2 className="text-lg font-semibold tracking-tight text-[#f4ede4]">
                Gerador de Placa
              </h2>
              <p className="mt-1 text-sm text-[#b6a79b]">
                Preencha os campos e ajuste o tamanho e a posição vertical de cada linha.
              </p>
            </div>

            <form onSubmit={handleGenerate} className="space-y-4">
              {/* Posto / Graduação */}
              <div className="pb-3 border-b border-[#f4ede4]/8">
                <label
                  htmlFor="rank-input"
                  className="mb-1.5 block text-sm font-medium text-[#e5dbd1]"
                >
                  Posto / Graduação
                </label>
                <input
                  id="rank-input"
                  type="text"
                  list="postos-eb"
                  value={rankInput}
                  onChange={(e) => setRankInput(e.target.value)}
                  placeholder="Ex: 2º TEN"
                  maxLength={32}
                  autoComplete="off"
                  spellCheck={false}
                  className="w-full min-h-[44px] rounded-xl border border-[#f4ede4]/15 bg-[#120405] px-3.5 py-2 text-base font-medium text-white placeholder:text-[#7e6d64] transition-colors focus:border-[#c69f5d] focus:outline-none focus:ring-2 focus:ring-[#c69f5d]/30"
                />
                <datalist id="postos-eb">
                  {MILITARY_RANKS.map((rank) => (
                    <option key={rank} value={rank} />
                  ))}
                </datalist>
                <FieldSliders
                  fieldKey="rank"
                  labelPrefix="Posto ou Graduação"
                  adjustment={generatedConfig.adjustments.rank}
                  onChange={handleAdjustmentChange}
                />
              </div>

              {/* Nome */}
              <div className="pb-3 border-b border-[#f4ede4]/8">
                <label
                  htmlFor="name-input"
                  className="mb-1.5 block text-sm font-medium text-[#e5dbd1]"
                >
                  Nome
                </label>
                <input
                  id="name-input"
                  type="text"
                  value={nameInput}
                  onChange={(e) => setNameInput(e.target.value)}
                  placeholder="Ex: LUCAS MONTEIRO"
                  maxLength={48}
                  autoComplete="off"
                  spellCheck={false}
                  className="w-full min-h-[44px] rounded-xl border border-[#f4ede4]/15 bg-[#120405] px-3.5 py-2 text-base font-medium text-white placeholder:text-[#7e6d64] transition-colors focus:border-[#c69f5d] focus:outline-none focus:ring-2 focus:ring-[#c69f5d]/30"
                />
                <FieldSliders
                  fieldKey="name"
                  labelPrefix="Nome"
                  adjustment={generatedConfig.adjustments.name}
                  onChange={handleAdjustmentChange}
                />
              </div>

              {/* Função */}
              <div>
                <label
                  htmlFor="role-input"
                  className="mb-1.5 block text-sm font-medium text-[#e5dbd1]"
                >
                  Função
                </label>
                <input
                  id="role-input"
                  type="text"
                  value={roleInput}
                  onChange={(e) => setRoleInput(e.target.value)}
                  placeholder="Ex: COMANDANTE DE PELOTÃO"
                  maxLength={60}
                  autoComplete="off"
                  spellCheck={false}
                  className="w-full min-h-[44px] rounded-xl border border-[#f4ede4]/15 bg-[#120405] px-3.5 py-2 text-base font-medium text-white placeholder:text-[#7e6d64] transition-colors focus:border-[#c69f5d] focus:outline-none focus:ring-2 focus:ring-[#c69f5d]/30"
                />
                <FieldSliders
                  fieldKey="role"
                  labelPrefix="Função"
                  adjustment={generatedConfig.adjustments.role}
                  onChange={handleAdjustmentChange}
                />
              </div>

              {errorMessage && (
                <p role="alert" className="text-sm text-[#f39b8e]">
                  {errorMessage}
                </p>
              )}

              <div className="pt-1 flex flex-col gap-2.5">
                <button
                  type="submit"
                  className="inline-flex w-full min-h-[48px] items-center justify-center gap-2 rounded-xl bg-[#c69f5d] px-5 py-3 text-sm font-semibold text-[#170606] shadow-sm transition-colors hover:bg-[#d7b273] active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#c69f5d] whitespace-nowrap cursor-pointer"
                >
                  <Layers className="h-4 w-4" aria-hidden="true" />
                  <span>Gerar Arte</span>
                </button>

                <button
                  type="button"
                  onClick={handleReset}
                  className="inline-flex w-full min-h-[44px] items-center justify-center gap-2 rounded-xl border border-[#f4ede4]/12 bg-transparent px-4 py-2.5 text-sm font-medium text-[#c9bbb0] transition-colors hover:border-[#f4ede4]/25 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#c69f5d] whitespace-nowrap cursor-pointer"
                >
                  <RotateCcw className="h-4 w-4" aria-hidden="true" />
                  <span>Restaurar padrão</span>
                </button>
              </div>
            </form>

            {/* Output Actions */}
            <div className="mt-5 border-t border-[#f4ede4]/10 pt-5 space-y-2.5">
              <button
                type="button"
                onClick={handleExportPng}
                disabled={isExporting}
                className="inline-flex w-full min-h-[46px] items-center justify-center gap-2 rounded-xl border border-[#c69f5d]/40 bg-[#260c0d] px-4 py-2.5 text-sm font-medium text-[#f4ede4] transition-colors hover:bg-[#321012] hover:border-[#c69f5d]/70 disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#c69f5d] whitespace-nowrap cursor-pointer"
              >
                <Download className="h-4 w-4 text-[#dfb978]" aria-hidden="true" />
                <span>{isExporting ? 'Exportando PNG…' : 'Exportar PNG (Alta Resolução)'}</span>
              </button>

              <button
                type="button"
                onClick={() => setIsPresentationOpen(true)}
                className="inline-flex w-full min-h-[46px] items-center justify-center gap-2 rounded-xl border border-[#f4ede4]/15 bg-[#120405] px-4 py-2.5 text-sm font-medium text-[#f4ede4] transition-colors hover:border-[#f4ede4]/35 hover:bg-[#1e0809] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#c69f5d] whitespace-nowrap cursor-pointer"
              >
                <Maximize2 className="h-4 w-4 text-[#d6c9be]" aria-hidden="true" />
                <span>Apresentação em Tela Cheia</span>
              </button>
            </div>
          </section>

          {/* Dominant Centered Final Artwork Output */}
          <section
            aria-label="Arte final gerada"
            className="lg:col-span-8 lg:sticky lg:top-20 flex flex-col"
          >
            <div className="overflow-hidden rounded-2xl border border-[#f4ede4]/12 bg-[#0a0102] shadow-2xl shadow-black/60">
              <button
                type="button"
                onClick={() => setIsPresentationOpen(true)}
                title="Abrir em tela cheia"
                aria-label="Abrir arte final em modo apresentação em tela cheia"
                className="group relative block w-full aspect-video bg-[#0a0102] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#c69f5d] cursor-pointer"
              >
                <canvas
                  ref={canvasRef}
                  width={PREVIEW_DIMENSIONS.width}
                  height={PREVIEW_DIMENSIONS.height}
                  className="block h-full w-full object-contain"
                />
              </button>
            </div>

            {/* Quiet unboxed metadata footer line */}
            <div className="mt-3.5 flex flex-wrap items-center justify-between gap-3 px-1 text-xs text-[#a59488]">
              <div className="flex flex-wrap items-center gap-2 tabular-nums">
                <span>
                  PNG {EXPORT_DIMENSIONS.width} × {EXPORT_DIMENSIONS.height}
                </span>
                <span aria-hidden="true">·</span>
                <span>Ajuste automático e manual</span>
                <span aria-hidden="true">·</span>
                <span>100% offline</span>
              </div>

              {feedback && (
                <span role="status" className="font-medium text-[#dfb978]">
                  {feedback}
                </span>
              )}
            </div>
          </section>
        </div>
      </main>

      <PresentationOverlay
        isOpen={isPresentationOpen}
        config={generatedConfig}
        onClose={() => setIsPresentationOpen(false)}
      />

      <OfflineIndicator hidden={isPresentationOpen} />
    </div>
  );
}
