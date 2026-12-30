import React, { useState, useRef, useEffect } from 'react';
import { 
  Dialog, 
  DialogContent, 
  DialogHeader, 
  DialogTitle,
  DialogDescription 
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { 
  MessageSquare, 
  Link as LinkIcon, 
  Image as ImageIcon, 
  Loader2,
  CheckCircle2,
  Download,
  Copy,
  MapPin,
  Calendar,
  Users
} from 'lucide-react';
import { formatCurrency } from '@/lib/booking-types';
import { getEntryPricesForDate } from '@/lib/pricing-schedule';
import html2canvas from 'html2canvas';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from "@/hooks/use-toast";
import { formatProductDisplayName } from '@/utils/product-utils';
import { generateQrDataUrl } from '@/lib/qr-utils';

interface VoucherShareDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  booking: any;
  phone: string;
  dateStr: string;
  itemsList: string;
  code: string;
  onRefresh?: () => void;
}

export function VoucherShareDialog({
  open,
  onOpenChange,
  booking,
  phone,
  dateStr,
  itemsList,
  code,
  onRefresh
}: VoucherShareDialogProps) {
  const [loading, setLoading] = useState(false);
  const [imageGenerated, setImageGenerated] = useState<string | null>(null);
  const [qrBase64, setQrBase64] = useState<string>('');
  const voucherRef = useRef<HTMLDivElement>(null);
  const { toast } = useToast();

  const E_HERB = '🌿'; 
  const E_CAL = '📅';  
  const E_USER = '👤'; 
  const E_NOTE = '📝'; 
  const E_MONEY = '💰'; 
  const E_SPARK = '✨';  

  const name = booking.name || booking.customer_name || 'Cliente';

  const isPaid = booking.status === 'paid' || booking.status === 'confirmed' || booking.status === 'pago';
  const counterItems = (booking.order_items || []).filter((i: any) => 
    (i.product_id || i.product_name || '').toLowerCase().includes('balcão') || 
    (i.product_id || i.product_name || '').toLowerCase().includes('balcao')
  );
  const counterQty = counterItems.reduce((acc: number, i: any) => acc + (i.quantity || 1), 0);
  const counterTotal = counterQty * 50;

  const paidOnlineItems = (booking.order_items || []).filter((i: any) => (i.unit_price || 0) > 0);
  const itemsGrossSum = paidOnlineItems.reduce((acc: number, i: any) => acc + ((i.unit_price || 0) * (i.quantity || 1)), 0);

  let subtotalOnlineSemDesconto = itemsGrossSum;
  let onlineDiscountAmount = 0;

  if (itemsGrossSum > (booking.total_amount || 0) && (booking.total_amount || 0) > 0) {
    subtotalOnlineSemDesconto = itemsGrossSum;
    onlineDiscountAmount = Math.round((itemsGrossSum - (booking.total_amount || 0)) * 100) / 100;
  } else if ((booking.total_amount || 0) > 0 && (booking.notes || '').includes('10%')) {
    subtotalOnlineSemDesconto = Math.round(((booking.total_amount || 0) / 0.90) * 100) / 100;
    onlineDiscountAmount = Math.round((subtotalOnlineSemDesconto - (booking.total_amount || 0)) * 100) / 100;
  }

  const valorTotalBalcao = (!isPaid ? subtotalOnlineSemDesconto : 0) + counterTotal;

  useEffect(() => {
    setImageGenerated(null);
    if (code) {
      generateQrDataUrl(`https://balneariolessa.com.br/voucher/${code}`, 250)
        .then((dataUrl) => setQrBase64(dataUrl))
        .catch((err) => console.error('Failed to generate QR', err));
    } else {
      setQrBase64(null);
    }
  }, [booking?.id, code]);

  const updateVoucherSent = async () => {
    if (booking.id) {
      const id = String(booking.id).replace('order-', '').replace('booking-', '');
      const nowStr = new Date().toISOString();
      // We update both tables for this ID to guarantee the status is marked regardless of the tab/origin.
      await supabase.from('bookings').update({ last_voucher_sent_at: nowStr }).eq('id', id);
      
      const currentNotes = booking.notes || '';
      const notesUpdate = !currentNotes.includes('[VOUCHER ENVIADO]') ? { notes: currentNotes + ' [VOUCHER ENVIADO]' } : {};
      
      await supabase.from('orders').update({ 
        last_voucher_sent_at: nowStr,
        ...notesUpdate
      }).eq('id', id);
      
      if (onRefresh) onRefresh();
    }
  };

  const handleSendText = () => {
    const message = 
      E_HERB + " *BALNEÁRIO FAMÍLIA LESSA*\n\n" +
      "Esse é seu voucher de confirmação da sua reserva e o resumo do seu pedido para apresentar caso seja solicitado.\n\n" +
      E_CAL + " *Data:* " + dateStr + "\n" +
      E_USER + " *Titular:* " + name + "\n\n" +
      E_NOTE + " *Resumo do Pedido:*\n" + itemsList + "\n\n" +
      (!isPaid 
        ? E_MONEY + " *Valor no Balcão (Sem Desconto):* " + formatCurrency(valorTotalBalcao) + "\n" +
          "🏷️ *Valor Online (10% OFF):* " + formatCurrency(booking.total_amount) + " (se pago no site)\n" +
          `⚠️ *Aviso:* O desconto de 10% é exclusivo do site para ambas opções (Inteira R$ ${getEntryPricesForDate(booking.visit_date).full} ou Meia/Solidária R$ ${getEntryPricesForDate(booking.visit_date).half}). No balcão da bilheteria o valor cobrado é normal, sem desconto.\n\n`
        : E_MONEY + " *Total Pago Online (10% OFF):* " + formatCurrency(booking.total_amount) + "\n" +
          (counterQty > 0 ? "💵 *Entradas no Balcão:* " + counterQty + "x entradas a pagar na bilheteria pelo valor normal (" + formatCurrency(counterTotal) + ")\n\n" : "\n")
      ) +
      "Voucher: https://balneariolessa.com.br/voucher/" + code + "\n\n" +
      E_SPARK + " *Aguardamos vocês para o lazer que a sua família merece.*";

    const waLink = "https://api.whatsapp.com/send?phone=55" + phone + "&text=" + encodeURIComponent(message);
    window.open(waLink, "_blank");
    updateVoucherSent();
    onOpenChange(false);
  };

  const handleSendLink = () => {
    const message = "Olá! Segue o link do seu voucher para o Balneário Lessa. Sua reserva está confirmada!\n" +
      "https://balneariolessa.com.br/voucher/" + code + "\n\n" +
      "Aguardamos vocês!";
    
    const waLinkLink = "https://api.whatsapp.com/send?phone=55" + phone + "&text=" + encodeURIComponent(message);
    window.open(waLinkLink, "_blank");
    updateVoucherSent();
    onOpenChange(false);
  };

  const handleCopyExistingImage = async () => {
    if (!imageGenerated) return;
    try {
      const blob = await (await fetch(imageGenerated)).blob();
      await navigator.clipboard.write([
         new ClipboardItem({ 'image/png': blob })
      ]);
      toast({ title: "Imagem Copiada!", description: "A imagem do voucher foi copiada. Agora basta colar no WhatsApp do cliente." });
    } catch (err) {
      console.error("Clipboard copy failed", err);
      toast({ 
        title: "Erro ao copiar", 
        description: "Não foi possível copiar automaticamente. Use o botão de baixar.", 
        variant: "destructive" 
      });
    }
  };

  const handleGenerateImage = async () => {
    setLoading(true);
    try {
      if (!voucherRef.current) return;

      const buildVoucherBlobPromise = async (): Promise<{ blob: Blob; dataUrl: string }> => {
        // Garante que o QR Code em base64 esteja gerado localmente antes do html2canvas
        let activeQr = qrBase64;
        if (!activeQr && code) {
          try {
            const b64 = await generateQrDataUrl(`https://balneariolessa.com.br/voucher/${code}`, 250);
            if (b64) {
              activeQr = b64;
              setQrBase64(b64);
              await new Promise((r) => setTimeout(r, 80));
            }
          } catch (err) {
            console.warn('Falha ao gerar QR local:', err);
          }
        }

        if (!voucherRef.current) {
          throw new Error('Container do voucher indisponível.');
        }

        const imgs = Array.from(voucherRef.current.querySelectorAll('img'));
        await Promise.all(
          imgs.map(async (img) => {
            if (!img.complete) {
              await new Promise<void>((resolve) => {
                const t = setTimeout(resolve, 400);
                img.onload = () => { clearTimeout(t); resolve(); };
                img.onerror = () => { clearTimeout(t); resolve(); };
              });
            }
            if (typeof img.decode === 'function') {
              await Promise.race([
                img.decode().catch(() => {}),
                new Promise<void>((r) => setTimeout(r, 300)),
              ]);
            }
          })
        );

        const canvas = await html2canvas(voucherRef.current, {
          backgroundColor: '#ffffff',
          scale: 2,
          useCORS: true,
          logging: false,
          width: 800,
          windowWidth: 800,
          scrollX: 0,
          scrollY: 0,
          onclone: (clonedDoc) => {
            const clonedHost = clonedDoc.getElementById('voucher-share-capture-host');
            if (clonedHost) {
              clonedHost.style.position = 'static';
              clonedHost.style.left = '0px';
              clonedHost.style.top = '0px';
              if (activeQr) {
                const qrImg = clonedHost.querySelector<HTMLImageElement>('img[alt="QR Code"]');
                if (qrImg) qrImg.src = activeQr;
              }
            }
          },
        });

        // Garantia absoluta: desenha o QR Code nítido diretamente no canvas final dentro da caixa branca
        if (!activeQr) {
          try {
            const fallbackCode = code || booking?.confirmation_code || booking?.id?.replace(/-/g, '').slice(0, 8).toUpperCase() || 'VOUCHER';
            activeQr = await generateQrDataUrl(`https://balneariolessa.com.br/voucher/${fallbackCode}`, 288);
          } catch {}
        }
        if (activeQr && voucherRef.current) {
          const qrBoxEl = voucherRef.current.querySelector<HTMLElement>('[data-h2c-qr-box="true"]');
          const qrImgEl = voucherRef.current.querySelector<HTMLElement>('[data-h2c-qr-img="true"]');
          const rootRect = voucherRef.current.getBoundingClientRect();
          const targetRect = qrImgEl?.getBoundingClientRect() || qrBoxEl?.getBoundingClientRect();
          if (rootRect.width > 0 && rootRect.height > 0 && targetRect && targetRect.width > 0 && targetRect.height > 0) {
            const scaleX = canvas.width / rootRect.width;
            const scaleY = canvas.height / rootRect.height;
            const inset = qrImgEl ? 0 : 12;
            const drawX = Math.round((targetRect.left - rootRect.left + inset) * scaleX);
            const drawY = Math.round((targetRect.top - rootRect.top + inset) * scaleY);
            const drawW = Math.round((targetRect.width - inset * 2) * scaleX);
            const drawH = Math.round((targetRect.height - inset * 2) * scaleY);

            await new Promise<void>((resolve) => {
              const imgObj = new Image();
              imgObj.onload = () => {
                const ctx = canvas.getContext('2d');
                if (ctx) {
                  ctx.imageSmoothingEnabled = false;
                  ctx.fillStyle = '#ffffff';
                  ctx.fillRect(drawX, drawY, drawW, drawH);
                  ctx.drawImage(imgObj, drawX, drawY, drawW, drawH);
                }
                resolve();
              };
              imgObj.onerror = () => resolve();
              imgObj.src = activeQr;
            });
          }
        }

        const dataUrl = canvas.toDataURL('image/png');
        const blob = await new Promise<Blob>((resolve, reject) => {
          canvas.toBlob((b) => {
            if (b) resolve(b);
            else reject(new Error('Falha ao converter imagem do voucher.'));
          }, 'image/png');
        });
        return { blob, dataUrl };
      };

      const renderPromise = buildVoucherBlobPromise();

      // Registra a cópia na área de transferência SINCRONAMENTE dentro do clique (usando Promise<Blob>),
      // evitando perda da ativação de gesto do navegador e sem depender de chamadas ao Supabase antes de copiar!
      let copiedAuto = false;
      const canUseClipboardItem =
        typeof navigator !== 'undefined' &&
        Boolean(navigator.clipboard?.write) &&
        typeof ClipboardItem !== 'undefined';

      let clipPromise: Promise<void> | null = null;
      if (canUseClipboardItem) {
        try {
          clipPromise = navigator.clipboard.write([
            new ClipboardItem({
              'image/png': renderPromise.then((r) => r.blob),
            }),
          ]);
        } catch {
          clipPromise = null;
        }
      }

      const { blob, dataUrl } = await renderPromise;
      setImageGenerated(dataUrl);

      if (clipPromise) {
        try {
          await clipPromise;
          copiedAuto = true;
        } catch {
          // Fallback direto caso o navegador não suporte Promise dentro de ClipboardItem
          try {
            await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
            copiedAuto = true;
          } catch (clipErr) {
            console.log('Clipboard API fallback failed:', clipErr);
          }
        }
      } else if (canUseClipboardItem) {
        try {
          await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
          copiedAuto = true;
        } catch (clipErr) {
          console.log('Clipboard API failed:', clipErr);
        }
      }

      if (copiedAuto) {
        toast({
          title: 'Imagem Copiada!',
          description: 'A imagem do voucher foi copiada automaticamente. Agora basta colar (Ctrl+V) no WhatsApp.',
        });
      } else {
        toast({
          title: 'Imagem Gerada!',
          description: 'Clique em "Copiar Imagem" abaixo ou baixe para enviar ao cliente.',
        });
      }

      // Marca como enviado em segundo plano para nunca atrasar nem bloquear a cópia
      void updateVoucherSent().catch((e) => console.warn('Aviso ao registrar envio do voucher:', e));
    } catch (err: any) {
      console.error('Erro ao gerar imagem do voucher:', err);
      toast({ title: 'Erro ao gerar imagem', description: err?.message || 'Tente novamente.', variant: 'destructive' });
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md bg-white rounded-[2.5rem] overflow-hidden p-0 border-none shadow-2xl flex flex-col max-h-[95vh]">
        <DialogHeader className="p-6 bg-emerald-900 text-white shrink-0 sticky top-0 z-20">
          <DialogTitle className="text-xl font-black uppercase flex items-center gap-2">
            <CheckCircle2 className="w-6 h-6 text-emerald-400" />
            Enviar Voucher
          </DialogTitle>
          <DialogDescription className="text-emerald-100/60 font-bold text-xs uppercase tracking-widest">
            Escolha o formato de envio para {name}
          </DialogDescription>
        </DialogHeader>

        <div className="p-6 space-y-4 overflow-y-auto custom-scrollbar">
          {/* OPTION 1: TEXT + EMOJIS */}
          <Button 
            onClick={handleSendText}
            className="w-full h-16 rounded-2xl bg-emerald-50 hover:bg-emerald-100 text-emerald-900 border-2 border-emerald-200 flex justify-start gap-4 px-6 transition-all group"
          >
            <div className="w-10 h-10 bg-emerald-600 rounded-xl flex items-center justify-center text-white shadow-lg group-hover:scale-110 transition-transform">
              <MessageSquare className="w-5 h-5" />
            </div>
            <div className="flex flex-col items-start">
              <span className="font-black text-sm uppercase">Opção 1 - Mensagem Completa</span>
              <span className="text-[10px] font-bold opacity-60">Texto organizado com emojis</span>
            </div>
          </Button>

          {/* OPTION 2: LINK ONLY */}
          <Button 
            onClick={handleSendLink}
            className="w-full h-16 rounded-2xl bg-blue-50 hover:bg-blue-100 text-blue-900 border-2 border-blue-200 flex justify-start gap-4 px-6 transition-all group"
          >
            <div className="w-10 h-10 bg-blue-600 rounded-xl flex items-center justify-center text-white shadow-lg group-hover:scale-110 transition-transform">
              <LinkIcon className="w-5 h-5" />
            </div>
            <div className="flex flex-col items-start">
              <span className="font-black text-sm uppercase">Opção 2 - Apenas Link</span>
              <span className="text-[10px] font-bold opacity-60">Gera prévia visual no WhatsApp</span>
            </div>
          </Button>

          {/* OPTION 3: IMAGE */}
          <Button 
            onClick={handleGenerateImage}
            disabled={loading}
            className="w-full h-16 rounded-2xl bg-amber-50 hover:bg-amber-100 text-amber-900 border-2 border-amber-200 flex justify-start gap-4 px-6 transition-all group"
          >
            <div className="w-10 h-10 bg-amber-500 rounded-xl flex items-center justify-center text-white shadow-lg group-hover:scale-110 transition-transform">
              {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : <ImageIcon className="w-5 h-5" />}
            </div>
            <div className="flex flex-col items-start">
              <span className="font-black text-sm uppercase">Opção 3 - Gerar Imagem</span>
              <span className="text-[10px] font-bold opacity-60">Cria imagem para copiar e colar</span>
            </div>
          </Button>

          {imageGenerated && (
            <div className="mt-4 p-4 bg-slate-50 rounded-2xl border-2 border-dashed border-slate-200 space-y-3">
              <p className="text-[10px] font-black text-center text-slate-500 uppercase tracking-widest">Imagem Gerada com Sucesso!</p>
              <img src={imageGenerated} alt="Voucher" className="w-full rounded-lg shadow-md border border-slate-200" />
              <div className="flex gap-2">
                 <Button asChild variant="outline" className="flex-1 h-10 rounded-xl text-[10px] font-black">
                   <a href={imageGenerated} download={`Voucher_${code}.png`}>
                     <Download className="w-3.5 h-3.5 mr-2" /> BAIXAR
                   </a>
                 </Button>
                 <Button 
                    variant="outline" 
                    className="flex-1 h-10 rounded-xl text-[10px] font-black"
                    onClick={handleCopyExistingImage}
                 >
                    <Copy className="w-3.5 h-3.5 mr-2" /> COPIAR NOVAMENTE
                 </Button>
              </div>
            </div>
          )}
        </div>

        {/* HIDDEN VOUCHER FOR IMAGE GENERATION (Table-based layout 100% compatível com html2canvas — sem flex/gap quebrando) */}
        <div
          id="voucher-share-capture-host"
          style={{ position: 'fixed', top: '0px', left: '-9999px', width: '800px', opacity: 1, pointerEvents: 'none', zIndex: -1 }}
        >
           <div
             ref={voucherRef}
             style={{
               width: '800px',
               backgroundColor: '#ffffff',
               borderRadius: '28px',
               border: '2px solid #d1fae5',
               fontFamily: 'Arial, Helvetica, sans-serif',
               boxSizing: 'border-box',
               overflow: 'hidden',
             }}
           >
              {/* Header */}
              <table
                cellPadding={0}
                cellSpacing={0}
                style={{
                  width: '100%',
                  backgroundColor: '#043d1f',
                  borderBottom: '4px solid #facc15',
                  borderCollapse: 'collapse',
                }}
              >
                <tbody>
                  <tr>
                    <td style={{ padding: '28px 36px', verticalAlign: 'middle' }}>
                      <div style={{ fontSize: '26px', fontWeight: 900, color: '#ffffff', textTransform: 'uppercase', letterSpacing: '0.5px', lineHeight: '30px', marginBottom: '4px' }}>
                        BALNEÁRIO LESSA
                      </div>
                      <div style={{ color: '#a7f3d0', fontWeight: 700, fontSize: '11px', textTransform: 'uppercase', letterSpacing: '2px', lineHeight: '16px' }}>
                        SEU VOUCHER DIGITAL
                      </div>
                    </td>
                    <td style={{ padding: '28px 36px', textAlign: 'right', verticalAlign: 'middle', width: '240px' }}>
                      <span
                        style={{
                          display: 'inline-block',
                          backgroundColor: '#facc15',
                          color: '#022c16',
                          fontSize: '12px',
                          fontWeight: 900,
                          padding: '10px 18px',
                          borderRadius: '9999px',
                          textTransform: 'uppercase',
                          letterSpacing: '0.8px',
                          lineHeight: '14px',
                        }}
                      >
                        {booking.status === 'paid' || booking.status === 'confirmed' ? '✓ ENTRADA CONFIRMADA' : '⏳ AGUARDANDO PGTO'}
                      </span>
                    </td>
                  </tr>
                </tbody>
              </table>

              {/* Body (2 colunas em tabela fixa — impossível encavalar ou "voar") */}
              <table
                cellPadding={0}
                cellSpacing={0}
                style={{ width: '100%', tableLayout: 'fixed', borderCollapse: 'collapse', backgroundColor: '#ffffff' }}
              >
                <tbody>
                  <tr>
                    {/* Left Column */}
                    <td style={{ width: '275px', padding: '28px 16px 28px 36px', verticalAlign: 'top' }}>
                      <div
                        style={{
                          backgroundColor: '#f8fafc',
                          border: '2px solid #e2e8f0',
                          borderRadius: '20px',
                          padding: '18px 14px',
                          textAlign: 'center',
                        }}
                      >
                        <div
                          data-h2c-qr-box="true"
                          style={{
                            display: 'block',
                            width: '168px',
                            height: '168px',
                            margin: '0 auto 12px auto',
                            padding: '10px',
                            backgroundColor: '#ffffff',
                            borderRadius: '16px',
                            border: '2px solid #e2e8f0',
                            boxSizing: 'border-box',
                          }}
                        >
                          {qrBase64 ? (
                            <img
                              data-h2c-qr-img="true"
                              src={qrBase64}
                              width={144}
                              height={144}
                              alt="QR Code"
                              style={{ width: '144px', height: '144px', display: 'block' }}
                            />
                          ) : (
                            <div style={{ width: '144px', height: '144px', lineHeight: '144px', textAlign: 'center', backgroundColor: '#f8fafc', borderRadius: '12px', color: '#064e3b', fontWeight: 900, fontSize: '16px', fontFamily: 'monospace' }}>
                              #{code}
                            </div>
                          )}
                        </div>
                        <div style={{ fontSize: '10px', fontWeight: 900, color: '#64748b', textTransform: 'uppercase', letterSpacing: '2px', lineHeight: '14px', marginBottom: '4px' }}>
                          CÓDIGO DE ACESSO
                        </div>
                        <div style={{ fontSize: '24px', fontWeight: 900, color: '#043d1f', fontFamily: 'monospace', letterSpacing: '1.5px', lineHeight: '28px' }}>
                          # {code}
                        </div>
                      </div>

                      <div
                        style={{
                          marginTop: '16px',
                          backgroundColor: '#fffbeb',
                          borderRadius: '16px',
                          padding: '14px',
                          border: '1px solid #fde68a',
                        }}
                      >
                        <div style={{ fontSize: '11px', fontWeight: 900, color: '#043d1f', textTransform: 'uppercase', letterSpacing: '0.5px', lineHeight: '16px', marginBottom: '6px' }}>
                          📍 LOCALIZAÇÃO
                        </div>
                        <div style={{ fontSize: '11px', color: '#1e293b', fontWeight: 700, lineHeight: '16px', marginBottom: '4px' }}>
                          Via Araras, Setor 09 – Ariquemes/RO
                        </div>
                        <div style={{ fontSize: '10px', color: '#475569', fontWeight: 500, lineHeight: '15px', marginBottom: '10px' }}>
                          Apresente este QR Code na entrada para validação.
                        </div>
                        <div style={{ backgroundColor: '#facc15', color: '#022c16', fontWeight: 900, borderRadius: '10px', fontSize: '10px', padding: '8px 10px', textAlign: 'center', lineHeight: '14px' }}>
                          📍 VER NO GOOGLE MAPS
                        </div>
                      </div>

                      <div
                        style={{
                          marginTop: '12px',
                          backgroundColor: '#ecfdf5',
                          borderRadius: '14px',
                          padding: '10px 12px',
                          border: '1px solid #a7f3d0',
                          textAlign: 'center',
                        }}
                      >
                        <div style={{ fontSize: '9.5px', fontWeight: 900, color: '#065f46', textTransform: 'uppercase', letterSpacing: '0.4px', lineHeight: '13px', marginBottom: '3px' }}>
                          🔎 CONSULTAR RESERVA ONLINE
                        </div>
                        <div style={{ fontSize: '9.5px', color: '#043d1f', fontWeight: 800, lineHeight: '13px', wordBreak: 'break-all' }}>
                          www.balneariolessa.com.br/consultar
                        </div>
                      </div>
                    </td>

                    {/* Right Column */}
                    <td style={{ width: '525px', padding: '28px 36px 28px 16px', verticalAlign: 'top' }}>
                      {/* Top 4 Stats Cards em tabela fixa */}
                      <table
                        cellPadding={0}
                        cellSpacing={8}
                        style={{ width: '100%', tableLayout: 'fixed', borderCollapse: 'separate', margin: '-8px -8px 0 -8px' }}
                      >
                        <tbody>
                          <tr>
                            <td style={{ width: '25%', backgroundColor: '#f8fafc', padding: '12px 8px', borderRadius: '14px', border: '1px solid #e2e8f0', textAlign: 'center', verticalAlign: 'top' }}>
                              <div style={{ fontSize: '9px', fontWeight: 900, color: '#64748b', textTransform: 'uppercase', lineHeight: '12px', marginBottom: '6px' }}>
                                📅 DATA VISITA
                              </div>
                              <div style={{ fontSize: '12px', fontWeight: 900, color: '#0f172a', lineHeight: '16px' }}>
                                {dateStr}
                              </div>
                            </td>
                            <td style={{ width: '25%', backgroundColor: '#f8fafc', padding: '12px 8px', borderRadius: '14px', border: '1px solid #e2e8f0', textAlign: 'center', verticalAlign: 'top' }}>
                              <div style={{ fontSize: '9px', fontWeight: 900, color: '#64748b', textTransform: 'uppercase', lineHeight: '12px', marginBottom: '6px' }}>
                                👤 TITULAR
                              </div>
                              <div style={{ fontSize: '11px', fontWeight: 800, color: '#0f172a', lineHeight: '15px', wordBreak: 'break-word' }}>
                                {name}
                              </div>
                            </td>
                            <td style={{ width: '25%', backgroundColor: isPaid ? '#dcfce7' : '#fef3c7', padding: '12px 8px', borderRadius: '14px', border: isPaid ? '1px solid #86efac' : '1px solid #fcd34d', textAlign: 'center', verticalAlign: 'top' }}>
                              <div style={{ fontSize: '9px', fontWeight: 900, color: isPaid ? '#166534' : '#78350f', textTransform: 'uppercase', lineHeight: '12px', marginBottom: '6px' }}>
                                {isPaid ? 'TOTAL PAGO' : 'NO BALCÃO'}
                              </div>
                              <div style={{ fontSize: '13px', fontWeight: 900, color: isPaid ? '#14532d' : '#78350f', lineHeight: '16px', marginBottom: '3px' }}>
                                {formatCurrency(isPaid ? (booking.total_amount || 0) : valorTotalBalcao)}
                              </div>
                              <div style={{ fontSize: '8px', fontWeight: 800, color: isPaid ? '#15803d' : '#92400e', textTransform: 'uppercase', lineHeight: '11px' }}>
                                {isPaid ? 'CONFIRMADO' : 'SEM DESCONTO'}
                              </div>
                            </td>
                            <td style={{ width: '25%', backgroundColor: '#f0fdf4', padding: '12px 8px', borderRadius: '14px', border: '1px solid #bbf7d0', textAlign: 'center', verticalAlign: 'top' }}>
                              <div style={{ fontSize: '9px', fontWeight: 900, color: '#166534', textTransform: 'uppercase', lineHeight: '12px', marginBottom: '6px' }}>
                                {isPaid ? 'DESCONTO' : 'ONLINE ANTECIP.'}
                              </div>
                              <div style={{ fontSize: '13px', fontWeight: 900, color: '#15803d', lineHeight: '16px', marginBottom: '3px' }}>
                                {isPaid ? formatCurrency(onlineDiscountAmount) : formatCurrency(booking.total_amount || 0)}
                              </div>
                              <div style={{ fontSize: '8px', fontWeight: 900, color: '#166534', textTransform: 'uppercase', lineHeight: '11px' }}>
                                10% OFF
                              </div>
                            </td>
                          </tr>
                        </tbody>
                      </table>

                      {!isPaid && (
                        <div style={{ marginTop: '14px', backgroundColor: '#fffbeb', border: '1px solid #fde68a', borderRadius: '12px', padding: '10px 14px', fontSize: '10px', fontWeight: 700, color: '#92400e', lineHeight: '15px' }}>
                          ⚠️ <strong>Atenção Bilheteria:</strong> O desconto de 10% é exclusivo do site. Se pagar no balcão, o valor é normal sem desconto: <strong>{formatCurrency(valorTotalBalcao)}</strong>.
                        </div>
                      )}

                      {/* Divisor Itens Inclusos */}
                      <table
                        cellPadding={0}
                        cellSpacing={0}
                        style={{ width: '100%', marginTop: '20px', marginBottom: '12px', borderCollapse: 'collapse' }}
                      >
                        <tbody>
                          <tr>
                            <td style={{ width: '35%', verticalAlign: 'middle' }}>
                              <div style={{ height: '1px', backgroundColor: '#fde047' }} />
                            </td>
                            <td style={{ textAlign: 'center', padding: '0 10px', fontSize: '10px', fontWeight: 900, color: '#043d1f', textTransform: 'uppercase', letterSpacing: '1.2px', whiteSpace: 'nowrap' }}>
                              ITENS INCLUSOS
                            </td>
                            <td style={{ width: '35%', verticalAlign: 'middle' }}>
                              <div style={{ height: '1px', backgroundColor: '#fde047' }} />
                            </td>
                          </tr>
                        </tbody>
                      </table>

                      {/* Grid 2 colunas em tabela para os itens */}
                      <table
                        cellPadding={0}
                        cellSpacing={8}
                        style={{ width: '100%', tableLayout: 'fixed', borderCollapse: 'separate', margin: '0 -8px' }}
                      >
                        <tbody>
                          {(() => {
                            const items = booking.order_items || [];
                            const rows: any[][] = [];
                            for (let idx = 0; idx < items.length; idx += 2) {
                              rows.push(items.slice(idx, idx + 2));
                            }
                            return rows.map((pair, rIdx) => (
                              <tr key={rIdx}>
                                {pair.map((item: any, cIdx: number) => {
                                  const unitPrice = item.unit_price ?? (item.total_price / (item.quantity || 1));
                                  const displayName = formatProductDisplayName(item.product_id, unitPrice, item.product_name);
                                  const isQuad =
                                    (item.product_id || '').toLowerCase().includes('quad') ||
                                    (item.product_name || '').toLowerCase().includes('quad');
                                  const quadSlot = isQuad
                                    ? (item.metadata?.time_slot ||
                                      item.metadata?.time ||
                                      (booking.quad_reservations?.find((q: any) =>
                                        (q.quad_type || q.type || '').toUpperCase() === (item.product_id || '').toUpperCase() ||
                                        (item.product_id || '').toUpperCase().includes((q.quad_type || q.type || '').toUpperCase()) ||
                                        (item.product_name || '').toUpperCase().includes((q.quad_type || q.type || '').toUpperCase())
                                      )?.time_slot) ||
                                      booking.quad_reservations?.[0]?.time_slot ||
                                      '')
                                    : '';

                                  return (
                                    <td
                                      key={cIdx}
                                      style={{
                                        width: '50%',
                                        backgroundColor: '#f8fafc',
                                        padding: '10px 12px',
                                        borderRadius: '12px',
                                        border: '1px solid #e2e8f0',
                                        verticalAlign: 'middle',
                                      }}
                                    >
                                      <div
                                        style={{
                                          fontSize: '12px',
                                          fontWeight: 800,
                                          color: '#0f172a',
                                          lineHeight: '16px',
                                          textDecoration: item.is_redeemed ? 'line-through' : 'none',
                                          opacity: item.is_redeemed ? 0.55 : 1,
                                        }}
                                      >
                                        <span style={{ color: item.is_redeemed ? '#16a34a' : '#059669', marginRight: '6px' }}>✓</span>
                                        {item.quantity}x {displayName}
                                      </div>
                                      {quadSlot && (
                                        <div
                                          style={{
                                            display: 'inline-block',
                                            marginTop: '4px',
                                            color: '#043d1f',
                                            fontWeight: 900,
                                            fontSize: '9px',
                                            backgroundColor: '#fef9c3',
                                            padding: '2px 6px',
                                            borderRadius: '4px',
                                            border: '1px solid #fde047',
                                            lineHeight: '12px',
                                          }}
                                        >
                                          Horário: {quadSlot}
                                        </div>
                                      )}
                                    </td>
                                  );
                                })}
                                {pair.length === 1 && <td style={{ width: '50%' }} />}
                              </tr>
                            ));
                          })()}
                        </tbody>
                      </table>

                      {(booking.order_items || []).some((item: any) => {
                        const txt = `${item.product_id || ''} ${item.product_name || ''}`.toLowerCase();
                        return txt.includes('quiosque') || txt.includes('kiosk');
                      }) && (
                        <div style={{ marginTop: '14px', backgroundColor: '#fef2f2', border: '1px solid #fca5a5', borderRadius: '12px', padding: '10px 14px', fontSize: '10px', color: '#7f1d1d', lineHeight: '15px' }}>
                          <div style={{ fontWeight: 900, textTransform: 'uppercase', letterSpacing: '0.5px', color: '#991b1b', marginBottom: '4px' }}>
                            ⚠️ AVISOS E PROIBIÇÕES DOS QUIOSQUES
                          </div>
                          <div style={{ fontWeight: 700, marginBottom: '2px' }}>
                            ✕ Proibido levar quaisquer tipos de bebidas (adquiridas apenas no local).
                          </div>
                          <div style={{ fontWeight: 700, marginBottom: '2px' }}>
                            ✕ Proibido levar ou utilizar quaisquer itens de vidro (permitido apenas plástico e descartáveis).
                          </div>
                          <div style={{ fontWeight: 700, color: '#065f46' }}>
                            ✓ É permitido levar todo tipo de alimento. Carvão por conta do cliente.
                          </div>
                        </div>
                      )}
                    </td>
                  </tr>
                </tbody>
              </table>
           </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
