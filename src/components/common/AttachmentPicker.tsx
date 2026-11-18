import React from 'react';
import { Camera, Paperclip } from 'lucide-react';

interface AttachmentPickerProps {
  fileName: string;
  onSelect: (name: string, dataUrl: string) => void;
  accept?: string;
}

export const AttachmentPicker: React.FC<AttachmentPickerProps> = ({
  fileName,
  onSelect,
  accept = '.pdf,image/*',
}) => {
  const handleFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onSelect(file.name, reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  return (
    <div className="space-y-1">
      <div className="grid grid-cols-2 gap-2">
        <label className="flex items-center justify-center gap-1.5 px-2.5 py-2 bg-sky-50 hover:bg-sky-100 border border-sky-200 rounded-xl cursor-pointer text-[11px] font-bold text-[#00668F] transition-colors">
          <Camera size={14} className="shrink-0" />
          <span className="truncate">Tomar Foto</span>
          <input
            type="file"
            accept="image/*"
            capture="environment"
            onChange={handleFile}
            className="hidden"
          />
        </label>
        <label className="flex items-center justify-center gap-1.5 px-2.5 py-2 bg-slate-50 hover:bg-slate-100 border border-dashed border-slate-300 rounded-xl cursor-pointer text-[11px] font-bold text-slate-700 transition-colors">
          <Paperclip size={14} className="shrink-0 text-[#00668F]" />
          <span className="truncate">Subir Archivo / PDF</span>
          <input
            type="file"
            accept={accept}
            onChange={handleFile}
            className="hidden"
          />
        </label>
      </div>
      {fileName && (
        <div className="text-[10px] font-semibold text-emerald-700 truncate px-1">
          ✓ Adjunto: {fileName}
        </div>
      )}
    </div>
  );
};
