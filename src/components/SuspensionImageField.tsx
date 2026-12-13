import React, { useState } from 'react';
import { compressImageFileToDataUrl } from '../lib/imageUtils';
import { Image as ImageIcon, Upload, Link as LinkIcon, Trash2, Loader2, AlertTriangle } from 'lucide-react';

interface SuspensionImageFieldProps {
  imageUrl: string;
  onImageUrlChange: (url: string) => void;
  autoShowOnDueDate?: boolean;
  onAutoShowChange?: (enabled: boolean) => void;
  showAutoToggle?: boolean;
  label?: string;
  helperText?: string;
}

export default function SuspensionImageField({
  imageUrl,
  onImageUrlChange,
  autoShowOnDueDate = true,
  onAutoShowChange,
  showAutoToggle = true,
  label = 'Imagem Padrão no Vencimento / Suspensão',
  helperText = 'Esta imagem será exibida automaticamente nas TVs deste cliente quando chegar a data de vencimento ou quando a exibição for suspensa.',
}: SuspensionImageFieldProps) {
  const [method, setMethod] = useState<'file' | 'url'>(() =>
    imageUrl && imageUrl.startsWith('http') ? 'url' : 'file'
  );
  const [isProcessing, setIsProcessing] = useState(false);
  const [localError, setLocalError] = useState('');

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setLocalError('');
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      setLocalError('Selecione um arquivo de imagem válido (PNG, JPG, WebP, etc.).');
      e.target.value = '';
      return;
    }

    setIsProcessing(true);
    try {
      const dataUrl = await compressImageFileToDataUrl(file);
      if (dataUrl.length > 850 * 1024) {
        setLocalError('A imagem ficou muito grande após compressão. Tente uma imagem menor ou informe uma URL.');
      } else {
        onImageUrlChange(dataUrl);
      }
    } catch (err: any) {
      setLocalError(err?.message || 'Erro ao carregar a imagem.');
    } finally {
      setIsProcessing(false);
      e.target.value = '';
    }
  };

  return (
    <div className="space-y-2.5 bg-slate-50 border border-slate-200 rounded-xl p-3.5">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <label className="text-[10px] font-bold text-slate-600 uppercase tracking-wider flex items-center gap-1.5">
          <ImageIcon className="w-3.5 h-3.5 text-indigo-500" />
          <span>{label}</span>
        </label>
        {imageUrl && (
          <button
            type="button"
            onClick={() => {
              onImageUrlChange('');
              setLocalError('');
            }}
            className="text-[10px] font-bold text-rose-600 hover:text-rose-700 flex items-center gap-1 cursor-pointer"
          >
            <Trash2 className="w-3 h-3" />
            Remover
          </button>
        )}
      </div>

      <p className="text-[10px] text-slate-500 leading-relaxed">{helperText}</p>

      {/* Mode toggle */}
      <div className="flex bg-white p-0.5 rounded-lg border border-slate-200 gap-1">
        <button
          type="button"
          onClick={() => {
            setMethod('file');
            setLocalError('');
          }}
          className={`flex-1 py-1.5 text-[10.5px] font-bold rounded-md flex items-center justify-center gap-1.5 transition cursor-pointer ${
            method === 'file'
              ? 'bg-indigo-600 text-white shadow-xs'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <Upload className="w-3 h-3" />
          Enviar do Computador
        </button>
        <button
          type="button"
          onClick={() => {
            setMethod('url');
            setLocalError('');
          }}
          className={`flex-1 py-1.5 text-[10.5px] font-bold rounded-md flex items-center justify-center gap-1.5 transition cursor-pointer ${
            method === 'url'
              ? 'bg-indigo-600 text-white shadow-xs'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <LinkIcon className="w-3 h-3" />
          Colar Link (URL)
        </button>
      </div>

      {method === 'file' ? (
        <label className="block border border-dashed border-indigo-300 hover:border-indigo-500 bg-white hover:bg-indigo-50/40 rounded-lg p-3 text-center transition cursor-pointer">
          <input
            type="file"
            accept="image/*"
            onChange={handleFileChange}
            className="hidden"
          />
          <div className="flex items-center justify-center gap-2 text-xs font-semibold text-indigo-700">
            {isProcessing ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Otimizando imagem...</span>
              </>
            ) : (
              <>
                <Upload className="w-4 h-4" />
                <span>{imageUrl ? 'Trocar imagem do computador' : 'Selecionar imagem do computador'}</span>
              </>
            )}
          </div>
        </label>
      ) : (
        <input
          type="url"
          value={imageUrl.startsWith('data:') ? '' : imageUrl}
          onChange={(e) => onImageUrlChange(e.target.value)}
          placeholder="https://exemplo.com/aviso-vencimento.jpg"
          className="w-full bg-white border border-slate-300 focus:border-indigo-500 rounded-lg px-3 py-2 text-xs text-slate-700 outline-none transition"
        />
      )}

      {imageUrl && (
        <div className="w-full aspect-video max-h-40 rounded-lg bg-slate-950 border border-slate-800 overflow-hidden flex items-center justify-center">
          <img
            src={imageUrl}
            alt="Prévia da imagem de vencimento"
            className="w-full h-full object-contain"
            referrerPolicy="no-referrer"
          />
        </div>
      )}

      {showAutoToggle && onAutoShowChange && (
        <label className="flex items-center gap-2 pt-1 cursor-pointer select-none">
          <input
            type="checkbox"
            checked={autoShowOnDueDate}
            onChange={(e) => onAutoShowChange(e.target.checked)}
            className="w-3.5 h-3.5 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
          />
          <span className="text-[10.5px] font-semibold text-slate-700">
            Exibir esta imagem automaticamente nas TVs quando chegar a data de vencimento
          </span>
        </label>
      )}

      {localError && (
        <div className="p-2 bg-rose-50 border border-rose-200 text-rose-700 rounded-lg text-[10.5px] flex items-start gap-1.5">
          <AlertTriangle className="w-3.5 h-3.5 shrink-0 text-rose-500 mt-0.5" />
          <span>{localError}</span>
        </div>
      )}
    </div>
  );
}
