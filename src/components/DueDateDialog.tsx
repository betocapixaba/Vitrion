import React, { useEffect, useState } from 'react';
import { Client, Screen } from '../types';
import {
  CalendarClock,
  Tv,
  Play,
  PauseCircle,
  CheckCircle2,
  AlertTriangle,
  X,
  RefreshCw,
  Phone,
  CalendarPlus,
  Loader2,
  Image as ImageIcon,
  Upload,
  Link as LinkIcon,
  ArrowLeft,
  Trash2,
} from 'lucide-react';
import { compressImageFileToDataUrl, normalizeDateToYYYYMMDD } from '../lib/imageUtils';

interface DueDateDialogProps {
  isOpen: boolean;
  onClose: () => void;
  dueClients: Client[];
  screens: Screen[];
  todayStr: string;
  defaultSuspensionImageUrl: string;
  onKeepExhibition: (client: Client) => Promise<void>;
  onSuspendExhibition: (client: Client, suspensionImageUrl: string) => Promise<void>;
  onRenewOneMonth: (client: Client) => Promise<void>;
  onKeepAllPending: () => Promise<void>;
  onSuspendAllPending: (suspensionImageUrl: string) => Promise<void>;
  processingClientId: string | null;
}

type SuspendTarget =
  | { mode: 'single'; client: Client }
  | { mode: 'all' };

function formatDateBR(dateStr?: string): string {
  const norm = normalizeDateToYYYYMMDD(dateStr);
  if (!norm) return dateStr || 'Sem data';
  const parts = norm.split('-');
  if (parts.length === 3) {
    return `${parts[2]}/${parts[1]}/${parts[0]}`;
  }
  return dateStr || 'Sem data';
}

function getDaysDiffLabel(vencimento: string, todayStr: string): { label: string; isToday: boolean } {
  const norm = normalizeDateToYYYYMMDD(vencimento) || vencimento;
  const [vy, vm, vd] = norm.split('-').map(Number);
  const [ty, tm, td] = todayStr.split('-').map(Number);
  const vDate = new Date(vy, (vm || 1) - 1, vd || 1);
  const tDate = new Date(ty, (tm || 1) - 1, td || 1);
  const diffDays = Math.round((tDate.getTime() - vDate.getTime()) / (1000 * 60 * 60 * 24));

  if (diffDays <= 0) {
    return { label: 'Vence hoje', isToday: true };
  }
  return {
    label: diffDays === 1 ? 'Vencido há 1 dia' : `Vencido há ${diffDays} dias`,
    isToday: false,
  };
}

export default function DueDateDialog({
  isOpen,
  onClose,
  dueClients,
  screens,
  todayStr,
  defaultSuspensionImageUrl,
  onKeepExhibition,
  onSuspendExhibition,
  onRenewOneMonth,
  onKeepAllPending,
  onSuspendAllPending,
  processingClientId,
}: DueDateDialogProps) {
  const [suspendTarget, setSuspendTarget] = useState<SuspendTarget | null>(null);
  const [imageMethod, setImageMethod] = useState<'file' | 'url'>('file');
  const [imageUrlInput, setImageUrlInput] = useState('');
  const [imageError, setImageError] = useState('');
  const [isProcessingImage, setIsProcessingImage] = useState(false);

  useEffect(() => {
    if (!isOpen) {
      setSuspendTarget(null);
      setImageError('');
      return;
    }
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (suspendTarget) {
          setSuspendTarget(null);
          setImageError('');
        } else {
          onClose();
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, suspendTarget, onClose]);

  if (!isOpen || dueClients.length === 0) return null;

  const pendingClients = dueClients.filter((c) => {
    const nv = normalizeDateToYYYYMMDD(c.vencimento);
    const nd = normalizeDateToYYYYMMDD(c.dueDecisionDate);
    return nd !== nv && !c.isSuspended;
  });
  const keptClients = dueClients.filter((c) => {
    const nv = normalizeDateToYYYYMMDD(c.vencimento);
    const nd = normalizeDateToYYYYMMDD(c.dueDecisionDate);
    return nd === nv && c.dueDecision === 'keep' && !c.isSuspended;
  });
  const suspendedClients = dueClients.filter((c) => {
    const nv = normalizeDateToYYYYMMDD(c.vencimento);
    const nd = normalizeDateToYYYYMMDD(c.dueDecisionDate);
    return c.isSuspended || (nd === nv && c.dueDecision === 'suspended');
  });

  const openSuspendImagePicker = (target: SuspendTarget) => {
    setImageError('');
    const prefilled =
      target.mode === 'single'
        ? target.client.suspensionImageUrl || defaultSuspensionImageUrl || ''
        : defaultSuspensionImageUrl || '';
    setImageUrlInput(prefilled);
    setImageMethod(prefilled.startsWith('http') ? 'url' : 'file');
    setSuspendTarget(target);
  };

  const handleLocalFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setImageError('');
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      setImageError('Por favor, selecione um arquivo de imagem válido (PNG, JPG, WebP, etc.).');
      e.target.value = '';
      return;
    }

    setIsProcessingImage(true);
    try {
      const compressedDataUrl = await compressImageFileToDataUrl(file);
      if (compressedDataUrl.length > 900 * 1024) {
        setImageError('Imagem ainda muito pesada após compressão. Tente uma imagem menor ou informe um link (URL).');
      } else {
        setImageUrlInput(compressedDataUrl);
      }
    } catch (err: any) {
      setImageError(err?.message || 'Erro ao carregar imagem selecionada.');
    } finally {
      setIsProcessingImage(false);
      e.target.value = '';
    }
  };

  const handleConfirmSuspend = async (skipImage = false) => {
    if (!suspendTarget) return;
    setImageError('');

    const finalImage = skipImage ? '' : imageUrlInput.trim();
    if (!skipImage && !finalImage) {
      setImageError('Adicione uma imagem (enviando do dispositivo ou colando a URL) ou clique em "Suspender sem imagem".');
      return;
    }

    if (
      !skipImage &&
      finalImage &&
      !finalImage.startsWith('http://') &&
      !finalImage.startsWith('https://') &&
      !finalImage.startsWith('data:image/')
    ) {
      setImageError('Informe uma URL válida iniciada com http:// ou https://, ou envie uma imagem do computador.');
      return;
    }

    if (suspendTarget.mode === 'single') {
      await onSuspendExhibition(suspendTarget.client, finalImage);
    } else {
      await onSuspendAllPending(finalImage);
    }
    setSuspendTarget(null);
  };

  return (
    <div
      className="fixed inset-0 z-[100] bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-4 font-sans"
      role="dialog"
      aria-modal="true"
      aria-labelledby="due-date-dialog-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
    >
      <div
        className="bg-white w-full max-w-2xl rounded-2xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[90vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="bg-gradient-to-r from-slate-900 via-slate-900 to-indigo-950 px-6 py-5 text-white flex items-start justify-between gap-4 border-b border-slate-800 shrink-0">
          <div className="flex items-start gap-3.5">
            <div className="w-10 h-10 rounded-xl bg-amber-500/20 border border-amber-400/30 text-amber-300 flex items-center justify-center shrink-0 mt-0.5">
              {suspendTarget ? <ImageIcon className="w-5 h-5" /> : <CalendarClock className="w-5 h-5" />}
            </div>
            <div className="space-y-1">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 id="due-date-dialog-title" className="text-base font-bold tracking-tight text-white">
                  {suspendTarget
                    ? 'Adicionar Imagem de Suspensão nas TVs'
                    : 'Aviso de Data de Vencimento'}
                </h2>
                {!suspendTarget && pendingClients.length > 0 && (
                  <span className="px-2 py-0.5 bg-amber-500 text-slate-950 text-[10px] font-extrabold uppercase tracking-wider rounded-md">
                    {pendingClients.length} Pendente{pendingClients.length > 1 ? 's' : ''}
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-300 leading-relaxed">
                {suspendTarget ? (
                  suspendTarget.mode === 'single' ? (
                    <>
                      Escolha a imagem que os monitores de{' '}
                      <strong className="text-white">{suspendTarget.client.establishmentName}</strong>{' '}
                      exibirão automaticamente ao suspender a exibição.
                    </>
                  ) : (
                    <>
                      Escolha a imagem que todas as TVs suspensas exibirão automaticamente ao parar a exibição.
                    </>
                  )
                ) : (
                  <>
                    A data de vencimento chegou para os estabelecimentos abaixo. Escolha se deseja{' '}
                    <strong className="text-emerald-300">manter as TVs em exibição</strong> ou{' '}
                    <strong className="text-rose-300">suspender a exibição</strong>.
                  </>
                )}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              onClose();
            }}
            className="p-1.5 text-slate-400 hover:text-white hover:bg-white/10 rounded-lg transition cursor-pointer shrink-0"
            title="Fechar caixa de diálogo"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {suspendTarget ? (
          /* SUSPENSION IMAGE PICKER VIEW */
          <div className="p-6 overflow-y-auto space-y-5 flex-1 min-h-0">
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => {
                  setSuspendTarget(null);
                  setImageError('');
                }}
                className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-600 hover:text-slate-900 cursor-pointer transition"
              >
                <ArrowLeft className="w-4 h-4" />
                Voltar para lista de vencimentos
              </button>
              <span className="text-[11px] font-semibold text-rose-700 bg-rose-50 border border-rose-200 px-2.5 py-1 rounded-lg">
                {suspendTarget.mode === 'single'
                  ? `Cliente: ${suspendTarget.client.establishmentName}`
                  : `${pendingClients.length} cliente(s) pendente(s)`}
              </span>
            </div>

            {/* Method Toggle: Upload file vs Paste URL */}
            <div className="flex bg-slate-100 p-1 rounded-xl border border-slate-200 gap-1">
              <button
                type="button"
                onClick={() => {
                  setImageMethod('file');
                  setImageError('');
                }}
                className={`flex-1 py-2 text-xs font-bold rounded-lg flex items-center justify-center gap-1.5 transition cursor-pointer ${
                  imageMethod === 'file'
                    ? 'bg-indigo-600 text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Upload className="w-3.5 h-3.5" />
                Enviar Imagem do Computador
              </button>
              <button
                type="button"
                onClick={() => {
                  setImageMethod('url');
                  setImageError('');
                }}
                className={`flex-1 py-2 text-xs font-bold rounded-lg flex items-center justify-center gap-1.5 transition cursor-pointer ${
                  imageMethod === 'url'
                    ? 'bg-indigo-600 text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <LinkIcon className="w-3.5 h-3.5" />
                Inserir Link (URL da Imagem)
              </button>
            </div>

            {imageMethod === 'file' ? (
              <div className="space-y-2">
                <label className="block border-2 border-dashed border-indigo-300 hover:border-indigo-500 bg-indigo-50/40 hover:bg-indigo-50/70 rounded-xl p-5 text-center transition cursor-pointer">
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleLocalFileUpload}
                    className="hidden"
                  />
                  <div className="flex flex-col items-center gap-2">
                    <div className="w-10 h-10 rounded-full bg-indigo-100 text-indigo-600 flex items-center justify-center">
                      {isProcessingImage ? (
                        <Loader2 className="w-5 h-5 animate-spin" />
                      ) : (
                        <Upload className="w-5 h-5" />
                      )}
                    </div>
                    <p className="text-xs font-bold text-slate-800">
                      {isProcessingImage
                        ? 'Otimizando imagem para as TVs...'
                        : 'Clique aqui para selecionar a imagem de aviso / suspensão'}
                    </p>
                    <p className="text-[11px] text-slate-500">
                      Formatos aceitos: PNG, JPG, JPEG, WebP. A imagem será exibida em tela cheia nos monitores.
                    </p>
                  </div>
                </label>
              </div>
            ) : (
              <div className="space-y-1.5">
                <label className="text-[11px] font-bold text-slate-600 uppercase tracking-wider block">
                  URL Direta da Imagem
                </label>
                <input
                  type="url"
                  value={imageUrlInput.startsWith('data:') ? '' : imageUrlInput}
                  onChange={(e) => setImageUrlInput(e.target.value)}
                  placeholder="https://exemplo.com/aviso-vencimento.jpg"
                  className="w-full bg-white border border-slate-300 focus:border-indigo-500 rounded-xl px-3.5 py-2.5 text-xs text-slate-800 outline-none transition"
                />
                <p className="text-[10.5px] text-slate-500">
                  Cole o link direto de uma imagem hospedada na internet para ser exibida nas TVs.
                </p>
              </div>
            )}

            {/* Live Preview */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold text-slate-600 uppercase tracking-wider">
                  Pré-visualização na Tela da TV
                </span>
                {imageUrlInput && (
                  <button
                    type="button"
                    onClick={() => setImageUrlInput('')}
                    className="text-[11px] font-semibold text-rose-600 hover:text-rose-700 flex items-center gap-1 cursor-pointer"
                  >
                    <Trash2 className="w-3 h-3" />
                    Remover imagem
                  </button>
                )}
              </div>

              <div className="w-full aspect-video rounded-xl bg-slate-950 border border-slate-800 overflow-hidden flex items-center justify-center relative">
                {imageUrlInput ? (
                  <img
                    src={imageUrlInput}
                    alt="Pré-visualização de suspensão na TV"
                    className="w-full h-full object-contain"
                    referrerPolicy="no-referrer"
                  />
                ) : (
                  <div className="text-center p-6 space-y-1.5 text-slate-400">
                    <ImageIcon className="w-8 h-8 mx-auto text-slate-600" />
                    <p className="text-xs font-semibold text-slate-300">
                      Nenhuma imagem selecionada ainda
                    </p>
                    <p className="text-[10.5px] text-slate-500">
                      Envie uma imagem acima ou cole uma URL para visualizar como aparecerá na TV.
                    </p>
                  </div>
                )}
              </div>
            </div>

            {imageError && (
              <div className="p-3 bg-rose-50 border border-rose-200 text-rose-700 rounded-xl text-xs flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0 text-rose-500 mt-0.5" />
                <span>{imageError}</span>
              </div>
            )}

            {/* Confirm Suspension Actions */}
            <div className="pt-2 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2.5">
              <button
                type="button"
                disabled={processingClientId !== null || isProcessingImage}
                onClick={() => handleConfirmSuspend(true)}
                className="px-3.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-bold transition cursor-pointer disabled:opacity-50"
              >
                Suspender sem imagem
              </button>

              <button
                type="button"
                disabled={processingClientId !== null || isProcessingImage}
                onClick={() => handleConfirmSuspend(false)}
                className="px-4 py-2.5 bg-rose-600 hover:bg-rose-500 disabled:opacity-60 text-white rounded-xl text-xs font-bold flex items-center gap-2 transition cursor-pointer shadow-sm"
              >
                {processingClientId !== null ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <PauseCircle className="w-4 h-4" />
                )}
                <span>Confirmar Suspensão e Exibir Imagem nas TVs</span>
              </button>
            </div>
          </div>
        ) : (
          /* STANDARD DUE CLIENTS LIST VIEW */
          <>
            {/* Summary Strip & Batch Actions */}
            <div className="bg-slate-50 border-b border-slate-200 px-6 py-3 flex flex-wrap items-center justify-between gap-3 shrink-0">
              <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold">
                <span className="px-2.5 py-1 rounded-lg bg-amber-50 border border-amber-200 text-amber-800">
                  Pendentes: <strong>{pendingClients.length}</strong>
                </span>
                <span className="px-2.5 py-1 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800">
                  Em Exibição: <strong>{keptClients.length}</strong>
                </span>
                <span className="px-2.5 py-1 rounded-lg bg-rose-50 border border-rose-200 text-rose-800">
                  Suspensas: <strong>{suspendedClients.length}</strong>
                </span>
              </div>

              {pendingClients.length > 1 && (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={processingClientId !== null}
                    onClick={onKeepAllPending}
                    className="px-2.5 py-1.5 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white rounded-lg text-[10.5px] font-bold flex items-center gap-1 transition cursor-pointer shadow-xs"
                  >
                    <Play className="w-3 h-3" />
                    Manter Todas
                  </button>
                  <button
                    type="button"
                    disabled={processingClientId !== null}
                    onClick={() => openSuspendImagePicker({ mode: 'all' })}
                    className="px-2.5 py-1.5 bg-rose-600 hover:bg-rose-500 disabled:opacity-50 text-white rounded-lg text-[10.5px] font-bold flex items-center gap-1 transition cursor-pointer shadow-xs"
                  >
                    <PauseCircle className="w-3 h-3" />
                    Suspender Todas
                  </button>
                </div>
              )}
            </div>

            {/* Client List */}
            <div className="p-6 overflow-y-auto space-y-3.5 flex-1 min-h-0">
              {dueClients.map((client) => {
                const clientScreens = screens.filter((s) => s.clientId === client.id);
                const isDecidedForThisDate =
                  normalizeDateToYYYYMMDD(client.dueDecisionDate) ===
                  normalizeDateToYYYYMMDD(client.vencimento);
                const isSuspended = Boolean(client.isSuspended);
                const isKept = isDecidedForThisDate && client.dueDecision === 'keep' && !isSuspended;
                const isPending = !isDecidedForThisDate && !isSuspended;
                const isBusy = processingClientId === client.id || processingClientId === '__ALL__';
                const diffInfo = client.vencimento
                  ? getDaysDiffLabel(client.vencimento, todayStr)
                  : { label: 'Vencido', isToday: false };
                const activeImage = client.suspensionImageUrl || defaultSuspensionImageUrl;

                return (
                  <div
                    key={client.id}
                    className={`rounded-xl border p-4 transition ${
                      isSuspended
                        ? 'bg-rose-50/50 border-rose-200'
                        : isKept
                          ? 'bg-emerald-50/40 border-emerald-200'
                          : 'bg-amber-50/60 border-amber-300 shadow-xs'
                    }`}
                  >
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                      <div className="space-y-1.5 min-w-0 flex-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <h3 className="text-sm font-bold text-slate-900 truncate">
                            {client.establishmentName}
                          </h3>
                          {isPending && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-100 border border-amber-300 text-amber-900 text-[10px] font-bold uppercase">
                              <AlertTriangle className="w-3 h-3 text-amber-600" />
                              Aguardando Decisão
                            </span>
                          )}
                          {isKept && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-100 border border-emerald-300 text-emerald-800 text-[10px] font-bold uppercase">
                              <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                              Exibição Mantida
                            </span>
                          )}
                          {isSuspended && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-rose-100 border border-rose-300 text-rose-800 text-[10px] font-bold uppercase">
                              <PauseCircle className="w-3 h-3 text-rose-600" />
                              Exibição Suspensa
                            </span>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-600">
                          <span className="font-mono font-bold text-slate-800">
                            📅 Vencimento: {formatDateBR(client.vencimento)}
                          </span>
                          <span
                            className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                              diffInfo.isToday
                                ? 'bg-amber-200/70 text-amber-950'
                                : 'bg-rose-100 text-rose-800'
                            }`}
                          >
                            {diffInfo.label}
                          </span>
                          <span className="inline-flex items-center gap-1 font-semibold text-indigo-700">
                            <Tv className="w-3.5 h-3.5" />
                            {clientScreens.length} {clientScreens.length === 1 ? 'TV vinculada' : 'TVs vinculadas'}
                          </span>
                          {client.phone && (
                            <span className="inline-flex items-center gap-1 text-slate-500">
                              <Phone className="w-3 h-3" />
                              {client.phone}
                            </span>
                          )}
                        </div>
                      </div>

                      {(isSuspended || Boolean(client.suspensionImageUrl)) && activeImage && (
                        <div className="shrink-0 flex items-center gap-2 bg-white border border-slate-200 rounded-lg p-1.5">
                          <img
                            src={activeImage}
                            alt="Imagem de vencimento/suspensão"
                            className="w-14 h-9 object-cover rounded bg-slate-900"
                            referrerPolicy="no-referrer"
                          />
                          <div className="flex flex-col items-start">
                            <span className="text-[9px] font-bold text-slate-500 uppercase">
                              {client.suspensionImageUrl ? 'Imagem do Cliente' : 'Imagem Padrão'}
                            </span>
                            <button
                              type="button"
                              onClick={() => openSuspendImagePicker({ mode: 'single', client })}
                              className="text-[10px] font-bold text-indigo-600 hover:text-indigo-800 cursor-pointer"
                            >
                              Trocar Imagem
                            </button>
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Action buttons */}
                    <div className="mt-3.5 pt-3 border-t border-slate-200/70 flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => onKeepExhibition(client)}
                          className={`px-3.5 py-2 rounded-lg text-xs font-bold flex items-center gap-1.5 transition cursor-pointer disabled:opacity-60 ${
                            isKept
                              ? 'bg-emerald-600 text-white shadow-xs ring-2 ring-emerald-500/30'
                              : 'bg-emerald-600 hover:bg-emerald-500 text-white shadow-xs'
                          }`}
                        >
                          {isBusy ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <Play className="w-3.5 h-3.5" />
                          )}
                          <span>{isSuspended ? 'Reativar e Manter TVs em Exibição' : 'Manter TVs em Exibição'}</span>
                        </button>

                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => openSuspendImagePicker({ mode: 'single', client })}
                          className={`px-3.5 py-2 rounded-lg text-xs font-bold flex items-center gap-1.5 transition cursor-pointer disabled:opacity-60 ${
                            isSuspended
                              ? 'bg-rose-700 text-white shadow-xs ring-2 ring-rose-500/30'
                              : 'bg-rose-600 hover:bg-rose-500 text-white shadow-xs'
                          }`}
                        >
                          {isBusy ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <PauseCircle className="w-3.5 h-3.5" />
                          )}
                          <span>{isSuspended ? 'Alterar Imagem / Suspensa' : 'Suspender Exibição'}</span>
                        </button>
                      </div>

                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => onRenewOneMonth(client)}
                        title="Avançar data de vencimento em +1 mês e manter/reativar TVs"
                        className="px-3 py-2 rounded-lg text-[11px] font-bold bg-white hover:bg-indigo-50 text-indigo-700 border border-indigo-200 flex items-center gap-1.5 transition cursor-pointer disabled:opacity-60"
                      >
                        <CalendarPlus className="w-3.5 h-3.5" />
                        <span>Renovar +1 Mês</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}

        {/* Footer */}
        <div className="bg-slate-50 border-t border-slate-200 px-6 py-3.5 flex items-center justify-between gap-3 shrink-0">
          <span className="text-[11px] text-slate-500 flex items-center gap-1.5">
            <RefreshCw className="w-3.5 h-3.5 text-indigo-500" />
            Alterações aplicadas em tempo real nas Smart TVs conectadas.
          </span>
          <button
            type="button"
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              onClose();
            }}
            className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-white rounded-lg text-xs font-bold transition cursor-pointer shrink-0"
          >
            Fechar / Decidir Depois
          </button>
        </div>
      </div>
    </div>
  );
}
