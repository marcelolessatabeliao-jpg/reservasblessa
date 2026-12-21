import React, { useState } from 'react';
import {
  FileText,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Eye,
  Download,
  Upload,
  ShieldCheck,
  Clock,
  Camera,
  RotateCcw,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useToast } from '@/hooks/use-toast';
import {
  ClubSubscription,
  ClubMember,
  ClubAttachment,
  InactivityReason,
  SubscriptionStatus,
} from '@/lib/club-types';
import {
  ClubDatabaseState,
  getPlanDocumentRule,
  memberHasProofUploaded,
  getMemberDocumentStatus,
  verifyMemberProofDocument,
  resolveSubscriptionInactivityStatus,
  compressImageFile,
  fileToDataUrl,
  formatDateBR,
  getClubStateSync,
  loadMemberPermanentDocs,
  applyPermanentDocsToSub,
  saveClubState,
  saveClubAttachmentAtomic,
  saveMemberPermanentDocs,
  getMemberResolvedAttachments,
} from '@/lib/club-service';

interface ClubDocumentVerificationPanelProps {
  subscription: ClubSubscription;
  onUpdateSub: (updatedSub: ClubSubscription, freshState?: ClubDatabaseState) => void;
  onPreviewAttachment?: (att: {
    name: string;
    dataUrl: string;
    mimeType: string;
    createdAt?: string;
  }) => void;
  compact?: boolean;
}

const isRealMediaUrl = (url?: string | null): boolean => {
  if (!url) return false;
  if (
    url === 'HAS_DOC_ATTACHED' ||
    url === 'HAS_DOC_REMOTE' ||
    url.startsWith('HAS_DOC_') ||
    url.includes('[COMPACTED_LOCAL]')
  ) {
    return false;
  }
  return (
    url.startsWith('data:') ||
    url.startsWith('http:') ||
    url.startsWith('https:') ||
    url.startsWith('/') ||
    url.startsWith('blob:')
  );
};

export const ClubDocumentVerificationPanel: React.FC<ClubDocumentVerificationPanelProps> = ({
  subscription,
  onUpdateSub,
  onPreviewAttachment,
  compact = false,
}) => {
  const { toast } = useToast();
  const [rejectingMemberId, setRejectingMemberId] = useState<string | null>(null);
  const [rejectionReason, setRejectionReason] = useState<string>('');
  const [rejectingAttachment, setRejectingAttachment] = useState<{
    memberId: string;
    doc: { id: string; name: string; dataUrl: string; mimeType: string; createdAt?: string };
  } | null>(null);
  const [attachmentRejectionReason, setAttachmentRejectionReason] = useState<string>('');
  const [isProcessing, setIsProcessing] = useState<boolean>(false);

  // Integrantes que necessitam de comprovação
  const membersRequiringDocs = (subscription.members || []).map((m, idx) => ({
    member: m,
    index: idx,
    rule: getPlanDocumentRule(m.modalityCode, m.modalityName),
    status: getMemberDocumentStatus(m, subscription),
    hasProof: memberHasProofUploaded(m, subscription),
  })).filter((item) => item.rule.requiresDocument);

  if (membersRequiringDocs.length === 0) {
    if (compact) return null;
    return (
      <div className="bg-emerald-50/70 border border-emerald-200 rounded-2xl p-4 text-xs text-emerald-900 flex items-center gap-3">
        <ShieldCheck className="w-5 h-5 text-emerald-700 shrink-0" />
        <div>
          <strong className="font-black block uppercase text-[11px] text-emerald-950">
            Comprovação Documental Dispensada
          </strong>
          <span className="text-emerald-800">
            Todos os integrantes deste cadastro possuem modalidades padrão (não exigem envio de comprovante adicional).
          </span>
        </div>
      </div>
    );
  }

  const approvedCount = membersRequiringDocs.filter((m) => m.hasProof && m.member.documentVerified).length;
  const pendingReviewCount = membersRequiringDocs.filter(
    (m) => m.hasProof && !m.member.documentVerified && !m.member.documentRejectionReason
  ).length;
  const missingUploadCount = membersRequiringDocs.filter((m) => !m.hasProof).length;
  const isFullyApproved = approvedCount === membersRequiringDocs.length && missingUploadCount === 0;

  const loadSingleSubFast = async (): Promise<{ allState: ClubDatabaseState; currentSub: ClubSubscription }> => {
    const allState = getClubStateSync();
    const baseSub = allState.subscriptions.find((s) => s.id === subscription.id) || subscription;
    const permCode = baseSub.subscriptionCode || baseSub.holderCpf || baseSub.id;
    try {
      const latestPerm = permCode ? await loadMemberPermanentDocs(permCode) : null;
      const currentSub = latestPerm ? applyPermanentDocsToSub(baseSub, latestPerm) : baseSub;
      return { allState, currentSub };
    } catch {
      return { allState, currentSub: baseSub };
    }
  };

  const handleApprove = async (member: ClubMember) => {
    try {
      setIsProcessing(true);
      const { allState, currentSub } = await loadSingleSubFast();

      // Unifica anexos existentes em subscription (painel) e currentSub (banco)
      const mergedAttachments = [
        ...(subscription.attachments || []),
        ...(currentSub.attachments || []).filter(
          (ca) => !subscription.attachments?.some((la) => la.dataUrl === ca.dataUrl)
        ),
      ];

      const updatedMembers = currentSub.members.map((m) => {
        if (m.id === member.id) {
          const localMember = subscription.members.find((lm) => lm.id === member.id);
          const effectiveProofUrl =
            localMember?.documentProofUrl ||
            m.documentProofUrl ||
            mergedAttachments.find((a) => a.dataUrl)?.dataUrl ||
            '';
          const effectiveProofName =
            localMember?.documentProofName ||
            m.documentProofName ||
            mergedAttachments.find((a) => a.dataUrl)?.name ||
            'Documento Aprovado';

          const mergedMemAtts = [
            ...(localMember?.attachments || []),
            ...(m.attachments || []).filter(
              (ma) => !localMember?.attachments?.some((la) => la.dataUrl === ma.dataUrl)
            ),
          ].map((att) => ({
            ...att,
            reviewStatus: 'APROVADO' as const,
            rejectionReason: undefined,
            reviewedAt: new Date().toISOString(),
          }));

          return {
            ...m,
            documentProofUrl: effectiveProofUrl,
            documentProofName: effectiveProofName,
            documentVerified: true,
            documentStatus: 'APROVADO' as const,
            documentRejectionReason: undefined,
            documentVerifiedAt: new Date().toISOString(),
            documentVerifiedBy: 'Administrador',
            // NÃO força a liberação do membro se a assinatura estiver inativa ou se houver débito
            status: currentSub.status === 'INACTIVE' ? 'INACTIVE' : (m.status || 'ACTIVE'),
            attachments: mergedMemAtts,
          };
        }
        return m;
      });

      // Motivos de inatividade atuais da assinatura
      const currentReasons = currentSub.inactivityReasons || (currentSub.inactivityReason ? [currentSub.inactivityReason] : []);
      const remainingReasons = currentReasons.filter(
        (r) => r !== 'FALTA_DOCUMENTOS' && (r as string) !== 'DOCUMENTO_PENDENTE' && (r as string) !== 'MENSALIDADE_E_DOCUMENTOS'
      );

      const hadOverdueDebt =
        currentSub.inactivityReason === 'MENSALIDADE_E_DOCUMENTOS' ||
        currentSub.inactivityReason === 'MENSALIDADE_VENCIDA' ||
        currentReasons.includes('MENSALIDADE_VENCIDA') ||
        (currentSub.invoices || []).some(
          (i) => i.status === 'OVERDUE' || (i.status === 'PENDING' && new Date(i.dueDate + 'T23:59:59') < new Date())
        );

      if (hadOverdueDebt && !remainingReasons.includes('MENSALIDADE_VENCIDA')) {
        remainingReasons.unshift('MENSALIDADE_VENCIDA');
      }

      // Se o cadastro está inativo ou possui débito, permanece rigorosamente INATIVO
      const shouldStayInactive =
        currentSub.status === 'INACTIVE' ||
        hadOverdueDebt ||
        remainingReasons.length > 0;

      const finalStatus: SubscriptionStatus = shouldStayInactive ? 'INACTIVE' : currentSub.status;
      const finalInactivityReason = shouldStayInactive
        ? (remainingReasons[0] || (hadOverdueDebt ? 'MENSALIDADE_VENCIDA' : currentSub.inactivityReason || 'MENSALIDADE_VENCIDA'))
        : undefined;
      const finalInactivityReasons = shouldStayInactive
        ? (remainingReasons.length > 0 ? remainingReasons : (hadOverdueDebt ? ['MENSALIDADE_VENCIDA' as InactivityReason] : undefined))
        : undefined;

      const updatedSub: ClubSubscription = {
        ...currentSub,
        holderEmail: subscription.holderEmail || currentSub.holderEmail,
        addressCep: subscription.addressCep || currentSub.addressCep,
        addressStreet: subscription.addressStreet || currentSub.addressStreet,
        addressNumber: subscription.addressNumber || currentSub.addressNumber,
        addressComplement: subscription.addressComplement || currentSub.addressComplement,
        addressNeighborhood: subscription.addressNeighborhood || currentSub.addressNeighborhood,
        addressCity: subscription.addressCity || currentSub.addressCity,
        addressState: subscription.addressState || currentSub.addressState,
        vehicleModel: subscription.vehicleModel || currentSub.vehicleModel,
        vehiclePlate: subscription.vehiclePlate || currentSub.vehiclePlate,
        vehicleColor: subscription.vehicleColor || currentSub.vehicleColor,
        notes: subscription.notes || currentSub.notes,
        endDate: subscription.endDate || currentSub.endDate,
        attachments: mergedAttachments.map((att) =>
          member.role === 'TITULAR'
            ? {
                ...att,
                reviewStatus: 'APROVADO' as const,
                rejectionReason: undefined,
                reviewedAt: new Date().toISOString(),
              }
            : att
        ),
        vehicleStickerStatus:
          member.role === 'TITULAR' && (subscription.vehicleStickerPhotoUrl || currentSub.vehicleStickerPhotoUrl)
            ? 'APROVADO'
            : currentSub.vehicleStickerStatus,
        vehicleStickerRejectionReason:
          member.role === 'TITULAR' ? undefined : currentSub.vehicleStickerRejectionReason,
        members: updatedMembers,
        // NUNCA força a liberação do cadastro se estiver em débito ou inativo
        status: finalStatus,
        transferCompleted: shouldStayInactive ? (currentSub.transferCompleted ?? false) : currentSub.transferCompleted,
        manuallyConfirmedTransfer: shouldStayInactive ? false : currentSub.manuallyConfirmedTransfer,
        inactivityReason: finalInactivityReason,
        inactivityReasons: finalInactivityReasons,
        isModifiedFromSeed: true,
        updatedAt: new Date().toISOString(),
      };

      const permCode = updatedSub.subscriptionCode || updatedSub.holderCpf || updatedSub.id;
      if (permCode) {
        await saveMemberPermanentDocs(permCode, updatedSub, 'DOC_APPROVE');
      }
      const nextSubs = allState.subscriptions.map((s) => (s.id === updatedSub.id ? updatedSub : s));
      const nextState: ClubDatabaseState = {
        ...allState,
        subscriptions: nextSubs,
      };
      const savedState = await saveClubState(nextState, { waitForCloud: true });
      onUpdateSub(updatedSub, savedState);

      toast({
        title: 'Documento Aprovado!',
        description: shouldStayInactive
          ? `Comprovação de ${member.fullName} aprovada com sucesso. O cadastro continua INATIVO por pendências de débito / mensalidade.`
          : `Comprovação de ${member.fullName} aprovada com sucesso.`,
      });
    } catch (e: any) {
      toast({
        title: 'Falha ao aprovar documento',
        description: e.message || 'Erro desconhecido.',
        variant: 'destructive',
      });
    } finally {
      setIsProcessing(false);
    }
  };

  const handleReject = async (member: ClubMember) => {
    if (!rejectionReason.trim()) {
      toast({
        title: 'Informe o motivo da recusa',
        description: 'Ex: Foto cortada/ilegível, documento vencido ou sem comprovação válida.',
        variant: 'destructive',
      });
      return;
    }

    try {
      setIsProcessing(true);
      const { allState, currentSub } = await loadSingleSubFast();

      const updatedMembers = currentSub.members.map((m) => {
        if (m.id === member.id) {
          return {
            ...m,
            documentVerified: false,
            documentStatus: 'REJEITADO' as const,
            documentRejectionReason: rejectionReason.trim(),
            status: 'INACTIVE' as const,
            manualStatusOverride: true,
          };
        }
        return m;
      });

      const updatedSub: ClubSubscription = {
        ...currentSub,
        members: updatedMembers,
        status: updatedMembers.every((m) => m.status === 'INACTIVE') ? 'INACTIVE' : currentSub.status,
        updatedAt: new Date().toISOString(),
        isModifiedFromSeed: true,
      };

      const permCode = updatedSub.subscriptionCode || updatedSub.holderCpf || updatedSub.id;
      if (permCode) {
        await saveMemberPermanentDocs(permCode, updatedSub, 'DOC_REJECT');
      }
      const nextSubs = allState.subscriptions.map((s) => (s.id === updatedSub.id ? updatedSub : s));
      const nextState: ClubDatabaseState = {
        ...allState,
        subscriptions: nextSubs,
      };
      const savedState = await saveClubState(nextState, { waitForCloud: true });
      onUpdateSub(updatedSub, savedState);
      setRejectingMemberId(null);
      setRejectionReason('');
      toast({
        title: 'Documento Rejeitado',
        description: `Notificação de recusa salva para ${member.fullName}. O titular poderá enviar novo arquivo.`,
        variant: 'destructive',
      });
    } catch (e: any) {
      toast({
        title: 'Falha ao recusar documento',
        description: e.message || 'Erro desconhecido.',
        variant: 'destructive',
      });
    } finally {
      setIsProcessing(false);
    }
  };

  const handleRevoke = async (member: ClubMember) => {
    try {
      setIsProcessing(true);
      const { allState, currentSub } = await loadSingleSubFast();

      const updatedMembers = currentSub.members.map((m) => {
        if (m.id === member.id) {
          return {
            ...m,
            documentVerified: false,
            documentStatus: memberHasProofUploaded(m, currentSub) ? ('EM_ANALISE' as const) : ('PENDENTE_ANEXO' as const),
            documentRejectionReason: undefined,
          };
        }
        return m;
      });

      const updatedSub: ClubSubscription = {
        ...currentSub,
        members: updatedMembers,
        updatedAt: new Date().toISOString(),
        isModifiedFromSeed: true,
      };

      const permCode = updatedSub.subscriptionCode || updatedSub.holderCpf || updatedSub.id;
      if (permCode) {
        await saveMemberPermanentDocs(permCode, updatedSub, 'DOC_REVOKE');
      }
      const nextSubs = allState.subscriptions.map((s) => (s.id === updatedSub.id ? updatedSub : s));
      const nextState: ClubDatabaseState = {
        ...allState,
        subscriptions: nextSubs,
      };
      const savedState = await saveClubState(nextState, { waitForCloud: true });
      onUpdateSub(updatedSub, savedState);
      toast({
        title: 'Validação Revogada',
        description: `O documento de ${member.fullName} voltou para o status de análise.`,
      });
    } catch (e: any) {
      toast({
        title: 'Erro ao revogar',
        description: e.message || 'Erro desconhecido.',
        variant: 'destructive',
      });
    } finally {
      setIsProcessing(false);
    }
  };

  const handleUploadMemberDoc = async (member: ClubMember, file: File) => {
    try {
      setIsProcessing(true);
      const rawDataUrl = file.type.startsWith('image/')
        ? await compressImageFile(file, 1800, 1800, 0.88)
        : await fileToDataUrl(file);

      const permCode = subscription.subscriptionCode || subscription.holderCpf || subscription.id;
      const rawAtt: ClubAttachment = {
        id: `att_${member.id}_${Date.now()}`,
        name: file.name,
        mimeType: file.type || 'application/octet-stream',
        dataUrl: rawDataUrl,
        createdAt: new Date().toISOString(),
      };

      // Sobe o arquivo real no Supabase Storage (club-files) + tabela club_attachments
      const newAtt = await saveClubAttachmentAtomic(permCode, subscription.id, member.id, rawAtt);

      const updatedMembers = subscription.members.map((m) => {
        if (m.id === member.id) {
          return {
            ...m,
            documentProofUrl: newAtt.dataUrl,
            documentProofName: newAtt.name,
            documentStatus: 'EM_ANALISE' as const,
            documentRejectionReason: undefined,
            documentVerified: false,
            attachments: [newAtt, ...(m.attachments || []).filter((a) => a.id !== newAtt.id)],
          };
        }
        return m;
      });

      const updatedSub: ClubSubscription = {
        ...subscription,
        attachments: [newAtt, ...(subscription.attachments || []).filter((a) => a.id !== newAtt.id)],
        members: updatedMembers,
        updatedAt: new Date().toISOString(),
        isModifiedFromSeed: true,
      };

      // Grava atomicamente na linha individual do cliente em public.club_records (1 linha ~8KB, sem full-scan!)
      await saveMemberPermanentDocs(permCode, updatedSub, 'UPLOAD_DOC_PANEL');
      const allState = getClubStateSync();
      const latestSubLocal = allState.subscriptions.find((s) => s.id === updatedSub.id);
      const safeUpdatedSub: ClubSubscription = latestSubLocal
        ? {
            ...latestSubLocal,
            attachments: updatedSub.attachments,
            members: updatedSub.members,
            updatedAt: updatedSub.updatedAt,
            isModifiedFromSeed: true,
          }
        : updatedSub;
      const nextSubs = (allState.subscriptions || []).map((s) =>
        s.id === safeUpdatedSub.id ? safeUpdatedSub : s
      );
      const nextState: ClubDatabaseState = {
        ...allState,
        subscriptions: nextSubs,
      };
      const savedState = await saveClubState(nextState, { waitForCloud: true });

      onUpdateSub(safeUpdatedSub, savedState);
      toast({
        title: 'Comprovante salvo permanentemente no Storage!',
        description: `Arquivo ${file.name} vinculado a ${member.fullName} e gravado definitivamente na nuvem.`,
      });
    } catch (e: any) {
      toast({
        title: 'Erro ao anexar arquivo',
        description: e.message || 'Tente novamente.',
        variant: 'destructive',
      });
    } finally {
      setIsProcessing(false);
    }
  };

  const handleReviewSingleAttachment = async (
    member: ClubMember,
    doc: { id: string; name: string; dataUrl: string; mimeType: string; createdAt?: string },
    reviewStatus: 'APROVADO' | 'REJEITADO',
    customReason?: string
  ) => {
    const cleanReason = (customReason ?? attachmentRejectionReason).trim();
    if (reviewStatus === 'REJEITADO' && !cleanReason) {
      toast({
        title: 'Informe o motivo da recusa',
        description: `Descreva por que o documento "${doc.name}" foi recusado para orientar o cliente.`,
        variant: 'destructive',
      });
      return;
    }

    try {
      setIsProcessing(true);
      const { allState, currentSub } = await loadSingleSubFast();
      const nowIso = new Date().toISOString();

      const targetUrl = doc.dataUrl || '';
      const targetId = doc.id;
      const targetName = (doc.name || '').trim().toLowerCase();

      const matchesDoc = (a: ClubAttachment) => {
        const aUrl = a.dataUrl || (a as any).fileUrl || '';
        const aName = (a.name || (a as any).fileName || '').trim().toLowerCase();
        return (
          (Boolean(targetId) && targetId !== 'primary-doc' && a.id === targetId) ||
          (Boolean(targetUrl) && aUrl === targetUrl) ||
          (Boolean(targetName) &&
            targetName !== 'documento comprobatório' &&
            targetName !== 'anexo do integrante' &&
            aName === targetName)
        );
      };

      const applyReviewToAttachment = (a: ClubAttachment): ClubAttachment =>
        matchesDoc(a)
          ? {
              ...a,
              reviewStatus,
              rejectionReason: reviewStatus === 'REJEITADO' ? cleanReason : undefined,
              reviewedAt: nowIso,
            }
          : a;

      // Mescla anexos da assinatura para nunca perder arquivos
      const baseSubAttachments: ClubAttachment[] = [
        ...(subscription.attachments || []),
        ...(currentSub.attachments || []).filter(
          (ca) => !(subscription.attachments || []).some((la) => la.dataUrl === ca.dataUrl)
        ),
      ];
      const updatedSubAttachments = baseSubAttachments.map(applyReviewToAttachment);

      const isCarStickerDoc =
        /carro|adesiv/i.test(doc.name || '') ||
        (Boolean(currentSub.vehicleStickerPhotoUrl) && currentSub.vehicleStickerPhotoUrl === targetUrl) ||
        (Boolean(subscription.vehicleStickerPhotoUrl) && subscription.vehicleStickerPhotoUrl === targetUrl);

      const updatedMembers = currentSub.members.map((m) => {
        if (m.id !== member.id) return m;
        const localMember = subscription.members.find((lm) => lm.id === member.id);
        const baseMemAtts: ClubAttachment[] = [
          ...(localMember?.attachments || []),
          ...(m.attachments || []).filter(
            (ma) => !(localMember?.attachments || []).some((la) => la.dataUrl === ma.dataUrl)
          ),
        ];

        const foundInMem = baseMemAtts.some(matchesDoc);
        const foundInSub = updatedSubAttachments.some(matchesDoc);
        let nextMemAtts = baseMemAtts.map(applyReviewToAttachment);

        // Se o documento estava apenas em member.documentProofUrl (sem entrada nos arrays), cria entrada explícita para persistir o status individual
        if (!foundInMem && !foundInSub && targetUrl) {
          nextMemAtts = [
            ...nextMemAtts,
            {
              id: targetId && targetId !== 'primary-doc' ? targetId : `doc-${Date.now()}`,
              name: doc.name,
              mimeType: doc.mimeType || 'image/jpeg',
              dataUrl: targetUrl,
              createdAt: doc.createdAt || nowIso,
              reviewStatus,
              rejectionReason: reviewStatus === 'REJEITADO' ? cleanReason : undefined,
              reviewedAt: nowIso,
            },
          ];
        }

        const tempMember: ClubMember = { ...m, attachments: nextMemAtts };
        const tempSub: ClubSubscription = { ...currentSub, attachments: updatedSubAttachments };
        const resolvedAfter = getMemberResolvedAttachments(tempMember, tempSub).filter((d) => isRealMediaUrl(d.dataUrl));

        const rejectedDocs = resolvedAfter.filter((d) => d.reviewStatus === 'REJEITADO');
        const allApproved =
          resolvedAfter.length > 0 && resolvedAfter.every((d) => d.reviewStatus === 'APROVADO');

        if (rejectedDocs.length > 0) {
          const combinedReason = rejectedDocs
            .map((d) => `${d.name}: ${d.rejectionReason || 'Documento recusado pela administração'}`)
            .join(' | ');
          return {
            ...m,
            attachments: nextMemAtts,
            documentVerified: false,
            documentStatus: 'REJEITADO' as const,
            documentRejectionReason: combinedReason,
          };
        }

        if (allApproved) {
          const prevReasons = m.inactivityReasons || (m.inactivityReason ? [m.inactivityReason] : []);
          const onlyOverdueLeft = prevReasons.includes('MENSALIDADE_VENCIDA');
          return {
            ...m,
            attachments: nextMemAtts,
            documentVerified: true,
            documentStatus: 'APROVADO' as const,
            documentRejectionReason: undefined,
            documentVerifiedAt: nowIso,
            documentVerifiedBy: 'Administrador',
            ...(onlyOverdueLeft
              ? {}
              : {
                  status: 'ACTIVE' as const,
                  manualStatusOverride: true,
                  inactivityReason: undefined,
                  inactivityReasons: undefined,
                  inactivityNotes: undefined,
                }),
          };
        }

        return {
          ...m,
          attachments: nextMemAtts,
          documentVerified: false,
          documentStatus: 'EM_ANALISE' as const,
          documentRejectionReason: undefined,
        };
      });

      const shouldInactivateWholePlan = isCarStickerDoc && reviewStatus === 'REJEITADO';
      const existingReasons =
        currentSub.inactivityReasons ||
        (currentSub.inactivityReason ? [currentSub.inactivityReason] : []);
      const nextReasonsForCarReject: InactivityReason[] = Array.from(
        new Set<InactivityReason>([...existingReasons, 'FALTA_DOCUMENTOS'])
      );
      const nextPrimaryReasonForCarReject: InactivityReason = nextReasonsForCarReject.includes('MENSALIDADE_VENCIDA')
        ? 'MENSALIDADE_E_DOCUMENTOS'
        : 'FALTA_DOCUMENTOS';

      const finalMembers = shouldInactivateWholePlan
        ? updatedMembers.map((m) => ({
            ...m,
            status: 'INACTIVE' as const,
            inactivityReason: nextPrimaryReasonForCarReject,
            inactivityReasons: nextReasonsForCarReject,
          }))
        : updatedMembers;

      const hasAnyActiveMember = finalMembers.some((m) => m.status === 'ACTIVE');
      const subWasDocInactive =
        currentSub.status === 'INACTIVE' &&
        (currentSub.inactivityReason === 'FALTA_DOCUMENTOS' ||
          (currentSub.inactivityReasons || []).includes('FALTA_DOCUMENTOS')) &&
        !(currentSub.inactivityReasons || []).includes('MENSALIDADE_VENCIDA');

      const updatedSub: ClubSubscription = {
        ...currentSub,
        attachments: updatedSubAttachments,
        members: finalMembers,
        status: shouldInactivateWholePlan
          ? 'INACTIVE'
          : reviewStatus === 'APROVADO' && (subWasDocInactive || hasAnyActiveMember)
          ? 'ACTIVE'
          : currentSub.status,
        manualStatusOverride: shouldInactivateWholePlan
          ? false
          : reviewStatus === 'APROVADO' && subWasDocInactive
          ? true
          : currentSub.manualStatusOverride,
        inactivityReason: shouldInactivateWholePlan
          ? nextPrimaryReasonForCarReject
          : reviewStatus === 'APROVADO' && subWasDocInactive
          ? undefined
          : currentSub.inactivityReason,
        inactivityReasons: shouldInactivateWholePlan
          ? nextReasonsForCarReject
          : reviewStatus === 'APROVADO' && subWasDocInactive
          ? undefined
          : currentSub.inactivityReasons,
        inactivityNotes: shouldInactivateWholePlan
          ? `Foto do carro adesivado recusada: ${cleanReason}`
          : reviewStatus === 'APROVADO' && subWasDocInactive
          ? undefined
          : currentSub.inactivityNotes,
        vehicleStickerStatus: isCarStickerDoc
          ? reviewStatus === 'REJEITADO'
            ? 'REJEITADO'
            : 'APROVADO'
          : currentSub.vehicleStickerStatus,
        vehicleStickerRejectionReason: isCarStickerDoc
          ? reviewStatus === 'REJEITADO'
            ? cleanReason
            : undefined
          : currentSub.vehicleStickerRejectionReason,
        isModifiedFromSeed: true,
        updatedAt: nowIso,
      };

      const resolvedSub = resolveSubscriptionInactivityStatus(updatedSub);

      const permCode = resolvedSub.subscriptionCode || resolvedSub.holderCpf || resolvedSub.id;
      if (permCode) {
        await saveMemberPermanentDocs(
          permCode,
          resolvedSub,
          reviewStatus === 'REJEITADO' ? 'DOC_SINGLE_REJECT' : 'DOC_SINGLE_APPROVE'
        );
      }
      const nextState: ClubDatabaseState = {
        ...allState,
        subscriptions: allState.subscriptions.map((s) => (s.id === resolvedSub.id ? resolvedSub : s)),
      };
      const savedState = await saveClubState(nextState, { waitForCloud: true });
      onUpdateSub(resolvedSub, savedState);

      setRejectingAttachment(null);
      setAttachmentRejectionReason('');

      toast({
        title:
          reviewStatus === 'REJEITADO'
            ? `Documento recusado: ${doc.name}`
            : `Documento aprovado: ${doc.name}`,
        description:
          reviewStatus === 'REJEITADO'
            ? shouldInactivateWholePlan
              ? `Plano INATIVADO para todos os integrantes até o envio de nova foto do carro. Motivo: "${cleanReason}"`
              : `Motivo registrado para o cliente: "${cleanReason}"`
            : `O arquivo "${doc.name}" foi marcado como aprovado.`,
        variant: reviewStatus === 'REJEITADO' ? 'destructive' : 'default',
      });
    } catch (err) {
      console.error('Erro ao avaliar documento individual:', err);
      toast({
        title: 'Erro ao salvar avaliação',
        description: 'Não foi possível salvar o status deste documento.',
        variant: 'destructive',
      });
    } finally {
      setIsProcessing(false);
    }
  };

  const handleDeleteDoc = async (member: ClubMember, doc: ClubAttachment) => {
    setIsProcessing(true);
    try {
      const targetUrl = doc.dataUrl || (doc as any).fileUrl || '';
      const targetId = doc.id;
      const targetName = (doc.name || '').trim().toLowerCase();
      const matchesTarget = (a: ClubAttachment) => {
        const aUrl = a.dataUrl || (a as any).fileUrl || '';
        const aName = (a.name || (a as any).fileName || '').trim().toLowerCase();
        return (
          a.id === targetId ||
          (Boolean(targetUrl) && aUrl === targetUrl) ||
          (Boolean(targetName) &&
            targetName !== 'documento comprobatório' &&
            targetName !== 'anexo do integrante' &&
            aName === targetName)
        );
      };

      const updatedMembers = subscription.members.map((m) => {
        if (m.id !== member.id) return m;
        const nextAtts = (m.attachments || []).filter((a) => !matchesTarget(a));
        const clearedPrimary =
          (Boolean(targetUrl) && m.documentProofUrl === targetUrl) ||
          (Boolean(targetName) && (m.documentProofName || '').trim().toLowerCase() === targetName);
        const nextPrimaryUrl = clearedPrimary ? (nextAtts[0]?.dataUrl || '') : (m.documentProofUrl || '');
        const nextPrimaryName = clearedPrimary ? (nextAtts[0]?.name || '') : (m.documentProofName || '');
        const hasAnyLeft = Boolean(nextPrimaryUrl) || nextAtts.length > 0;
        return {
          ...m,
          documentProofUrl: nextPrimaryUrl || undefined,
          documentProofName: nextPrimaryName || undefined,
          attachments: nextAtts,
          documentVerified: hasAnyLeft ? m.documentVerified : false,
          documentStatus: hasAnyLeft ? m.documentStatus : ('PENDENTE_ANEXO' as const),
        };
      });

      // Só remove de sub.attachments se nenhum OUTRO integrante estiver usando exatamente essa URL
      const stillUsedByOtherMember = updatedMembers.some(
        (m) =>
          m.id !== member.id &&
          (m.documentProofUrl === targetUrl ||
            (m.attachments || []).some((a) => (a.dataUrl || (a as any).fileUrl) === targetUrl))
      );

      const updatedSubAtts = stillUsedByOtherMember
        ? subscription.attachments || []
        : (subscription.attachments || []).filter((a) => !matchesTarget(a));

      const deletedIsCarPhoto =
        /carro|adesiv/i.test(doc.name || '') ||
        (Boolean(subscription.vehicleStickerPhotoUrl) &&
          subscription.vehicleStickerPhotoUrl === targetUrl);
      const remainingCarAtt = [
        ...updatedSubAtts,
        ...updatedMembers.flatMap((m) => m.attachments || []),
      ].find((a) => /carro|adesiv/i.test(a.name || (a as any).fileName || ''));
      const isFamilyPlan =
        subscription.contractType === 'FAMILY_PUBLICIDADE' ||
        /family|adesiv|publicidade/i.test(subscription.planSummaryLabel || '') ||
        updatedMembers.some(
          (m) =>
            m.modalityCode === 'PUBLICIDADE' ||
            /family|adesiv|publicidade/i.test(m.modalityName || '')
        );
      const shouldInactivateForMissingCar =
        deletedIsCarPhoto && isFamilyPlan && !remainingCarAtt;

      const existingDelReasons =
        subscription.inactivityReasons ||
        (subscription.inactivityReason ? [subscription.inactivityReason] : []);
      const nextDelReasons: InactivityReason[] = Array.from(
        new Set<InactivityReason>([...existingDelReasons, 'FALTA_DOCUMENTOS'])
      );
      const nextDelPrimaryReason: InactivityReason = nextDelReasons.includes('MENSALIDADE_VENCIDA')
        ? 'MENSALIDADE_E_DOCUMENTOS'
        : 'FALTA_DOCUMENTOS';

      const updatedSub: ClubSubscription = {
        ...subscription,
        attachments: updatedSubAtts,
        members: shouldInactivateForMissingCar
          ? updatedMembers.map((m) => ({
              ...m,
              status: 'INACTIVE' as const,
              inactivityReason: nextDelPrimaryReason,
              inactivityReasons: nextDelReasons,
            }))
          : updatedMembers,
        vehicleStickerPhotoUrl: deletedIsCarPhoto
          ? remainingCarAtt?.dataUrl || ''
          : subscription.vehicleStickerPhotoUrl,
        vehicleStickerPhotoName: deletedIsCarPhoto
          ? remainingCarAtt?.name || ''
          : subscription.vehicleStickerPhotoName,
        vehicleStickerStatus: deletedIsCarPhoto
          ? remainingCarAtt
            ? remainingCarAtt.reviewStatus === 'APROVADO'
              ? 'APROVADO'
              : remainingCarAtt.reviewStatus === 'REJEITADO'
                ? 'REJEITADO'
                : 'PENDENTE'
            : 'PENDENTE'
          : subscription.vehicleStickerStatus,
        status: shouldInactivateForMissingCar ? 'INACTIVE' : subscription.status,
        manualStatusOverride: shouldInactivateForMissingCar
          ? false
          : subscription.manualStatusOverride,
        inactivityReason: shouldInactivateForMissingCar
          ? nextDelPrimaryReason
          : subscription.inactivityReason,
        inactivityReasons: shouldInactivateForMissingCar
          ? nextDelReasons
          : subscription.inactivityReasons,
        inactivityNotes: shouldInactivateForMissingCar
          ? 'Foto do carro adesivado ausente (obrigatória para ativação do Plano Lessa Family).'
          : subscription.inactivityNotes,
        updatedAt: new Date().toISOString(),
        isModifiedFromSeed: true,
      };

      // Atualiza a tela imediatamente
      const allState = getClubStateSync();
      const nextSubs = (allState.subscriptions || []).map((s) =>
        s.id === updatedSub.id ? updatedSub : s
      );
      const nextState: ClubDatabaseState = { ...allState, subscriptions: nextSubs };
      onUpdateSub(updatedSub, nextState);

      try {
        if (!stillUsedByOtherMember) {
          if (targetId && targetId !== 'primary-doc' && !targetId.startsWith('att-') && !targetId.startsWith('sub-att-')) {
            await (supabase as any)
              .from('club_attachments')
              .update({ is_deleted: true })
              .eq('id', targetId);
          }
          if (targetUrl && targetUrl.startsWith('http')) {
            await (supabase as any)
              .from('club_attachments')
              .update({ is_deleted: true })
              .eq('public_url', targetUrl);
          }
        }
        if (doc.name && subscription.subscriptionCode) {
          let query = (supabase as any)
            .from('club_attachments')
            .update({ is_deleted: true })
            .eq('subscription_code', subscription.subscriptionCode)
            .eq('file_name', doc.name);
          if (member.id) {
            query = query.eq('member_id', member.id);
          }
          await query;
        }
      } catch (e) {
        console.warn('Erro ao marcar anexo como excluído em club_attachments:', e);
      }

      const permCode = subscription.subscriptionCode || subscription.holderCpf || subscription.id;
      if (permCode) {
        await saveMemberPermanentDocs(permCode, updatedSub, 'REMOVE_ATTACHMENT');
      }
      await saveClubState(nextState, { skipCloudSync: true });

      toast({
        title: 'Anexo removido',
        description: `"${doc.name}" foi excluído de ${member.fullName}.`,
      });
    } catch (err) {
      console.error('Erro ao excluir anexo:', err);
      toast({
        title: 'Erro ao excluir anexo',
        description: 'Não foi possível remover este documento.',
        variant: 'destructive',
      });
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div className="bg-gradient-to-br from-amber-50/90 via-white to-emerald-50/40 rounded-2xl border-2 border-amber-300 p-4 sm:p-5 space-y-4 shadow-sm animate-in fade-in">
      {/* CABEÇALHO DO PAINEL DE VALIDAÇÃO */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-amber-200 pb-3">
        <div className="flex items-start gap-2.5">
          <div className="p-2 rounded-xl bg-amber-400 text-slate-950 font-black shrink-0 mt-0.5">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h4 className="text-sm sm:text-base font-black text-amber-950 uppercase tracking-wide">
                Comprovação Documental Obrigatória ({membersRequiringDocs.length} integrante{membersRequiringDocs.length > 1 ? 's' : ''})
              </h4>
              <Badge
                className={
                  isFullyApproved
                    ? 'bg-emerald-600 text-white font-black text-[10px]'
                    : missingUploadCount > 0
                    ? 'bg-rose-600 text-white font-black text-[10px]'
                    : 'bg-amber-500 text-slate-950 font-black text-[10px] animate-pulse'
                }
              >
                {isFullyApproved
                  ? 'TODOS APROVADOS PELO ADMIN ✓'
                  : missingUploadCount > 0
                  ? `${missingUploadCount} PENDENTE(S) DE ANEXO`
                  : `${pendingReviewCount} AGUARDANDO VALIDAÇÃO DO ADMIN`}
              </Badge>
            </div>
            <p className="text-xs text-amber-900 mt-1 font-medium leading-relaxed">
              Além do pagamento financeiro, modalidades com gratuidade, desconto estudantil, infantil, 60+, PCD ou funcional 
              <strong> exigem documento comprobatório aprovado pelo Administrador</strong> para que o cadastro e a carteirinha fiquem ativos.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0 text-xs font-bold bg-white/90 px-3 py-1.5 rounded-xl border border-amber-200 shadow-2xs">
          <span className="text-slate-600">Status Validação:</span>
          <span className="text-emerald-700 font-black">{approvedCount} de {membersRequiringDocs.length} Aprovado(s)</span>
        </div>
      </div>

      {/* LISTAGEM DE INTEGRANTES COM REGRAS EXPLÍCITAS E CONTROLES DE VALIDAÇÃO */}
      <div className="space-y-4">
        {membersRequiringDocs.map(({ member, index, rule, status, hasProof }) => {
          const isHolder = member.role === 'TITULAR' || index === 0;
          const isRejectingThis = rejectingMemberId === member.id;

          // Anexos vinculados a este integrante (unifica comprovante principal, anexos individuais e anexos da assinatura)
          const memberDocs: ClubAttachment[] = getMemberResolvedAttachments(member, subscription);

          return (
            <div
              key={member.id}
              className={`rounded-2xl border-2 p-4 sm:p-5 space-y-3.5 transition-all shadow-xs ${
                hasProof && member.documentVerified
                  ? 'bg-emerald-50/60 border-emerald-300'
                  : member.documentRejectionReason
                  ? 'bg-rose-50/70 border-rose-300'
                  : hasProof
                  ? 'bg-amber-50/80 border-amber-400'
                  : 'bg-white border-amber-300 ring-2 ring-amber-200/50'
              }`}
            >
              {/* TOPO DO INTEGRANTE */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  {member.photoUrl ? (
                    <img
                      src={member.photoUrl}
                      alt={member.fullName}
                      className="w-12 h-12 rounded-full object-cover border-2 border-emerald-700 shadow-xs shrink-0"
                    />
                  ) : (
                    <div className="w-12 h-12 rounded-full bg-emerald-800 text-white font-black flex items-center justify-center text-sm shadow-xs shrink-0">
                      {member.fullName.slice(0, 2).toUpperCase()}
                    </div>
                  )}
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge className={isHolder ? 'bg-emerald-800 text-white font-black text-[10px]' : 'bg-blue-700 text-white font-black text-[10px]'}>
                        {isHolder ? 'TITULAR' : `DEPENDENTE #${index}`}
                      </Badge>
                      <span className="font-black text-sm sm:text-base text-slate-900">
                        {member.fullName}
                      </span>
                      <Badge className="bg-amber-400 text-slate-950 font-black text-[11px]">
                        {member.modalityName || 'Plano com Benefício'}
                      </Badge>
                      <span className="text-xs font-mono font-bold text-slate-500">
                        Cartão #{member.cardNumber}
                      </span>
                    </div>
                    <div className="text-[11.5px] text-slate-600 mt-0.5">
                      CPF: <strong>{member.cpf || 'Não informado'}</strong> • Nascimento: <strong>{member.birthDate ? formatDateBR(member.birthDate) : 'Não informado'}</strong>
                    </div>
                  </div>
                </div>

                {/* BADGE DE SITUAÇÃO DO DOCUMENTO */}
                <div className="flex items-center gap-2">
                  {hasProof && member.documentVerified ? (
                    <Badge className="bg-emerald-700 text-white font-black text-xs px-3 py-1 shadow-xs flex items-center gap-1.5">
                      <CheckCircle2 className="w-3.5 h-3.5" /> DOCUMENTO VALIDADO PELO ADMIN ✓
                    </Badge>
                  ) : member.documentRejectionReason ? (
                    <Badge className="bg-rose-700 text-white font-black text-xs px-3 py-1 shadow-xs flex items-center gap-1.5">
                      <XCircle className="w-3.5 h-3.5" /> DOCUMENTO RECUSADO
                    </Badge>
                  ) : hasProof ? (
                    <Badge className="bg-amber-500 text-slate-950 font-black text-xs px-3 py-1 shadow-xs flex items-center gap-1.5 animate-pulse">
                      <Clock className="w-3.5 h-3.5" /> EM ANÁLISE — AGUARDANDO ADMIN
                    </Badge>
                  ) : (
                    <Badge className="bg-rose-600 text-white font-black text-xs px-3 py-1 shadow-xs flex items-center gap-1.5">
                      <AlertTriangle className="w-3.5 h-3.5" /> FALTA ANEXAR COMPROVANTE
                    </Badge>
                  )}
                </div>
              </div>

              {/* QUADRO DO QUE É NECESSÁRIO E VÁLIDO PARA CADA CADASTRO */}
              <div className="bg-white rounded-xl border border-amber-300/80 p-3.5 sm:p-4 space-y-2 shadow-2xs">
                <div className="flex items-center gap-2 text-xs font-black uppercase text-amber-950 tracking-wider">
                  <FileText className="w-4 h-4 text-amber-700 shrink-0" />
                  <span>O que é aceito e válido para comprovar este benefício ({member.modalityName}):</span>
                </div>
                <p className="text-xs text-slate-700 font-medium leading-relaxed">
                  {rule.summary}
                </p>
                <div className="bg-amber-50/80 rounded-lg p-2.5 border border-amber-200 space-y-1">
                  <span className="text-[11px] font-black text-amber-950 uppercase block">
                    Documentos aceitos (basta enviar 1 destes):
                  </span>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-xs text-slate-800">
                    {rule.acceptedDocs.map((docDesc, dIdx) => (
                      <div key={dIdx} className="flex items-start gap-1.5 font-semibold">
                        <span className="text-emerald-700 font-bold shrink-0">✅</span>
                        <span>{docDesc}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* SEÇÃO DE ARQUIVOS ANEXADOS E AÇÕES DO ADMINISTRADOR */}
              <div className="bg-slate-50 rounded-xl border border-slate-200 p-3.5 sm:p-4 flex flex-col gap-3">
                {/* Cabeçalho + botão de anexar */}
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[11px] font-black uppercase text-slate-600 tracking-wide">
                    {hasProof
                      ? `Comprovantes anexados para conferência (${memberDocs.filter((d) => isRealMediaUrl(d.dataUrl)).length}):`
                      : 'Comprovante para conferência:'}
                  </span>
                  <div className="shrink-0">
                    <Label
                      htmlFor={`upload-doc-member-${member.id}`}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white hover:bg-slate-100 text-slate-800 border border-slate-300 rounded-lg font-bold text-xs cursor-pointer shadow-2xs transition-colors"
                    >
                      <Upload className="w-3.5 h-3.5 text-emerald-800" />
                      <span>{hasProof ? 'Substituir / Anexar Mais' : 'Anexar Documento'}</span>
                    </Label>
                    <input
                      id={`upload-doc-member-${member.id}`}
                      type="file"
                      accept="image/*,.pdf,.doc,.docx"
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) handleUploadMemberDoc(member, f);
                      }}
                    />
                  </div>
                </div>

                {/* Lista de documentos em largura total */}
                <div className="w-full min-w-0">
                  {hasProof ? (
                    <div className="space-y-2.5">
                      <div className="flex flex-col gap-2">
                        {memberDocs.filter((d) => isRealMediaUrl(d.dataUrl)).length === 0 && (
                          <div className="w-full rounded-lg border border-amber-400 bg-amber-50 px-3 py-2 text-xs text-amber-950 font-semibold flex items-center gap-2">
                            <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0" />
                            <span>
                              O registro antigo ({member.documentProofName || 'anexo anterior'}) está sem arquivo salvo na nuvem.
                              Reenvie o comprovante pelo botão acima para gravar permanentemente no Storage.
                            </span>
                          </div>
                        )}
                        {memberDocs.filter((d) => isRealMediaUrl(d.dataUrl)).map((doc) => {
                          const effectiveDocStatus =
                            doc.reviewStatus ||
                            (member.documentVerified || member.documentStatus === 'APROVADO'
                              ? 'APROVADO'
                              : 'EM_ANALISE');
                          const isDocRejected = effectiveDocStatus === 'REJEITADO';
                          const isDocApproved = effectiveDocStatus === 'APROVADO';
                          const isRejectingThisDoc =
                            rejectingAttachment?.memberId === member.id &&
                            (rejectingAttachment.doc.dataUrl === doc.dataUrl ||
                              rejectingAttachment.doc.id === doc.id);
                          const isCarPhoto = /carro|adesiv/i.test(doc.name || '');

                          return (
                            <div
                              key={doc.id}
                              className={`w-full rounded-xl border p-3 shadow-2xs transition-colors ${
                                isDocRejected
                                  ? 'bg-rose-50/90 border-rose-300'
                                  : isDocApproved
                                    ? 'bg-emerald-50/70 border-emerald-300'
                                    : 'bg-white border-slate-300'
                              }`}
                            >
                              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                                <div
                                  onClick={() =>
                                    onPreviewAttachment?.({
                                      name: doc.name,
                                      dataUrl: doc.dataUrl,
                                      mimeType: doc.mimeType,
                                      createdAt: doc.createdAt,
                                    })
                                  }
                                  className="inline-flex items-center gap-2.5 cursor-pointer hover:text-emerald-800 min-w-0 flex-1"
                                  title="Clique para visualizar o documento em tela cheia"
                                >
                                  {isRealMediaUrl(doc.dataUrl) && (doc.mimeType?.startsWith('image/') || doc.dataUrl?.startsWith('data:image/')) ? (
                                    <img
                                      src={doc.dataUrl}
                                      alt={doc.name}
                                      className="w-10 h-10 rounded-lg object-cover border border-slate-200 shrink-0"
                                    />
                                  ) : (
                                    <div className="w-10 h-10 rounded-lg bg-emerald-50 border border-emerald-200 flex items-center justify-center shrink-0">
                                      <FileText className="w-5 h-5 text-emerald-700" />
                                    </div>
                                  )}
                                  <div className="min-w-0 flex-1">
                                    <div className="flex flex-wrap items-center gap-2">
                                      <span className="truncate text-xs sm:text-sm font-bold text-slate-900" title={doc.name}>
                                        {doc.name}
                                      </span>
                                      {isDocApproved && (
                                        <Badge className="bg-emerald-700 text-white text-[10px] font-black px-2 py-0.5 whitespace-nowrap shrink-0">
                                          ✓ Aprovado
                                        </Badge>
                                      )}
                                      {isDocRejected && (
                                        <Badge className="bg-rose-600 text-white text-[10px] font-black px-2 py-0.5 whitespace-nowrap shrink-0">
                                          ✕ Recusado
                                        </Badge>
                                      )}
                                      {!isDocApproved && !isDocRejected && (
                                        <Badge className="bg-amber-400 text-slate-950 text-[10px] font-black px-2 py-0.5 whitespace-nowrap shrink-0">
                                          ⏳ Em análise
                                        </Badge>
                                      )}
                                    </div>
                                  </div>
                                </div>

                                <div className="flex items-center justify-end gap-1.5 sm:border-l sm:pl-2.5 border-slate-200 shrink-0">
                                  {!isDocApproved && (
                                    <button
                                      type="button"
                                      disabled={isProcessing}
                                      onClick={() => handleReviewSingleAttachment(member, doc, 'APROVADO')}
                                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer disabled:opacity-40 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-300"
                                      title="Aprovar somente este documento"
                                    >
                                      <CheckCircle2 className="w-3.5 h-3.5" />
                                      <span>Aprovar</span>
                                    </button>
                                  )}
                                  <button
                                    type="button"
                                    disabled={isProcessing}
                                    onClick={() => {
                                      setRejectingMemberId(null);
                                      setRejectingAttachment({ memberId: member.id, doc });
                                      setAttachmentRejectionReason(
                                        doc.rejectionReason ||
                                          (isCarPhoto
                                            ? 'Foto do carro fora do padrão: é obrigatório mostrar toda a traseira do veículo, o vidro com o adesivo e a placa legível para conferência do modelo.'
                                            : '')
                                      );
                                    }}
                                    className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer disabled:opacity-40 ${
                                      isDocRejected
                                        ? 'bg-rose-600 text-white'
                                        : 'bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-300'
                                    }`}
                                    title="Rejeitar somente este documento informando o motivo"
                                  >
                                    <XCircle className="w-3.5 h-3.5" />
                                    <span>Rejeitar</span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      onPreviewAttachment?.({
                                        name: doc.name,
                                        dataUrl: doc.dataUrl,
                                        mimeType: doc.mimeType,
                                        createdAt: doc.createdAt,
                                      })
                                    }
                                    className="p-1.5 rounded-lg hover:bg-emerald-50 text-emerald-800 hover:text-emerald-950 font-bold"
                                    title="Visualizar documento"
                                  >
                                    <Eye className="w-4 h-4" />
                                  </button>
                                  {isRealMediaUrl(doc.dataUrl) && (
                                    <a
                                      href={doc.dataUrl}
                                      download={doc.name}
                                      target="_blank"
                                      rel="noreferrer"
                                      className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-600 hover:text-slate-900"
                                      title="Baixar arquivo"
                                    >
                                      <Download className="w-4 h-4" />
                                    </a>
                                  )}
                                  <button
                                    type="button"
                                    disabled={isProcessing}
                                    onClick={(e) => {
                                      e.preventDefault();
                                      e.stopPropagation();
                                      handleDeleteDoc(member, doc);
                                    }}
                                    className="p-1.5 rounded-lg hover:bg-rose-50 text-rose-600 hover:text-rose-800 disabled:opacity-40 cursor-pointer"
                                    title="Apagar este anexo"
                                  >
                                    <Trash2 className="w-4 h-4" />
                                  </button>
                                </div>
                              </div>

                              {/* MOTIVO DA RECUSA INDIVIDUAL DESTE ANEXO */}
                              {isDocRejected && doc.rejectionReason && !isRejectingThisDoc && (
                                <div className="mt-2.5 bg-rose-100/90 border border-rose-300 text-rose-950 text-xs rounded-lg px-3 py-2 font-medium">
                                  <strong>⚠️ Motivo da recusa ({doc.name}):</strong> {doc.rejectionReason}
                                </div>
                              )}

                              {/* CAMPO INLINE PARA INFORMAR MOTIVO DA RECUSA INDIVIDUAL */}
                              {isRejectingThisDoc && (
                                <div className="mt-3 bg-white border-2 border-rose-300 rounded-xl p-3.5 space-y-2.5 animate-in fade-in">
                                  <div className="flex items-center justify-between gap-2 text-xs font-black text-rose-950 uppercase">
                                    <span>Motivo da recusa de &ldquo;{doc.name}&rdquo;:</span>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setRejectingAttachment(null);
                                        setAttachmentRejectionReason('');
                                      }}
                                      className="text-rose-700 hover:text-rose-900 font-bold shrink-0"
                                    >
                                      Cancelar ✕
                                    </button>
                                  </div>

                                  {/* Atalhos rápidos de motivo */}
                                  <div className="flex flex-wrap gap-1.5">
                                    {[
                                      'Foto do carro fora do padrão: é obrigatório mostrar toda a traseira do veículo, o vidro com o adesivo e a placa legível para conferência do modelo.',
                                      'Documento ilegível, borrado ou cortado. Envie uma foto nítida.',
                                      'Documento vencido ou incompatível com a modalidade contratada.',
                                    ].map((preset, pi) => (
                                      <button
                                        key={pi}
                                        type="button"
                                        onClick={() => setAttachmentRejectionReason(preset)}
                                        className="text-[11px] font-bold px-2.5 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-900 border border-rose-200 text-left cursor-pointer transition-colors"
                                      >
                                        {pi === 0 ? '🚗 Foto do carro sem traseira/placa' : pi === 1 ? '📷 Foto ilegível/cortada' : '📄 Documento vencido/incompatível'}
                                      </button>
                                    ))}
                                  </div>

                                  <textarea
                                    rows={2}
                                    value={attachmentRejectionReason}
                                    onChange={(e) => setAttachmentRejectionReason(e.target.value)}
                                    placeholder="Descreva o motivo da recusa deste documento específico..."
                                    className="w-full rounded-xl border border-rose-300 bg-white px-3 py-2 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-rose-500 resize-y"
                                  />
                                  <div className="flex justify-end gap-2">
                                    <Button
                                      type="button"
                                      size="sm"
                                      variant="ghost"
                                      onClick={() => {
                                        setRejectingAttachment(null);
                                        setAttachmentRejectionReason('');
                                      }}
                                      className="h-8 text-xs font-bold text-slate-600"
                                    >
                                      Voltar
                                    </Button>
                                    <Button
                                      type="button"
                                      size="sm"
                                      disabled={isProcessing}
                                      onClick={() => handleReviewSingleAttachment(member, doc, 'REJEITADO')}
                                      className="h-8 text-xs font-black bg-rose-600 hover:bg-rose-700 text-white"
                                    >
                                      Confirmar Recusa deste Documento
                                    </Button>
                                  </div>
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>

                      {member.documentRejectionReason && !member.documentVerified && (
                        <div className="bg-rose-100/80 border border-rose-300 text-rose-950 text-xs rounded-lg p-2.5 font-medium">
                          <strong>⚠️ Motivo da recusa registrada:</strong> {member.documentRejectionReason}
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="text-xs text-rose-700 font-bold flex items-center gap-1.5">
                      <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
                      <span>Nenhum documento anexado ainda. Anexe o arquivo acima para permitir a validação.</span>
                    </div>
                  )}
                </div>

                {/* BARRA DE AÇÕES GERAIS DO INTEGRANTE */}
                {hasProof && (
                  <div className="border-t border-slate-200 pt-2.5 flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[11px] text-slate-500 font-semibold">
                      {memberDocs.filter((d) => isRealMediaUrl(d.dataUrl)).length > 1
                        ? 'Ação em lote (todos os documentos deste integrante):'
                        : 'Ação rápida:'}
                    </span>
                    <div className="flex flex-wrap items-center gap-2">
                      {member.documentVerified ? (
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          disabled={isProcessing}
                          onClick={() => handleRevoke(member)}
                          className="h-8 text-xs font-bold border-amber-400 text-amber-900 bg-amber-50 hover:bg-amber-100 gap-1.5"
                          title="Revogar validação para reanálise"
                        >
                          <RotateCcw className="w-3.5 h-3.5" /> Desfazer Validação
                        </Button>
                      ) : (
                        <>
                          <Button
                            type="button"
                            size="sm"
                            disabled={isProcessing}
                            onClick={() => handleApprove(member)}
                            className="h-8 px-3.5 text-xs font-black bg-emerald-700 hover:bg-emerald-800 text-white shadow-xs gap-1.5 cursor-pointer"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />{' '}
                            {memberDocs.filter((d) => isRealMediaUrl(d.dataUrl)).length > 1
                              ? 'Aprovar Todos'
                              : 'Aprovar Documento'}
                          </Button>

                          <Button
                            type="button"
                            size="sm"
                            variant="destructive"
                            disabled={isProcessing}
                            onClick={() => {
                              setRejectingAttachment(null);
                              setRejectingMemberId(member.id);
                              setRejectionReason(member.documentRejectionReason || '');
                            }}
                            className="h-8 px-3.5 text-xs font-bold bg-rose-600 hover:bg-rose-700 text-white shadow-xs gap-1.5"
                          >
                            <XCircle className="w-3.5 h-3.5" />{' '}
                            {memberDocs.filter((d) => isRealMediaUrl(d.dataUrl)).length > 1
                              ? 'Rejeitar Todos'
                              : 'Rejeitar Documento'}
                          </Button>
                        </>
                      )}
                    </div>
                  </div>
                )}
              </div>

              {/* DIÁLOGO / CAMPO INLINE PARA RECUSA COM MOTIVO */}
              {isRejectingThis && (
                <div className="bg-rose-50 border-2 border-rose-300 rounded-xl p-3.5 space-y-2.5 animate-in fade-in">
                  <div className="flex items-center justify-between text-xs font-black text-rose-950 uppercase">
                    <span>Informe o motivo da recusa do documento de {member.fullName}:</span>
                    <button
                      type="button"
                      onClick={() => setRejectingMemberId(null)}
                      className="text-rose-700 hover:text-rose-900 text-xs font-bold"
                    >
                      Cancelar ✕
                    </button>
                  </div>
                  <Input
                    value={rejectionReason}
                    onChange={(e) => setRejectionReason(e.target.value)}
                    placeholder="Ex: Foto cortada/ilegível, comprovante de matrícula desatualizado ou vencido."
                    className="h-9 text-xs bg-white border-rose-300 focus-visible:ring-rose-500"
                  />
                  <div className="flex justify-end gap-2">
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      onClick={() => setRejectingMemberId(null)}
                      className="h-8 text-xs font-bold text-slate-600"
                    >
                      Voltar
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      disabled={isProcessing}
                      onClick={() => handleReject(member)}
                      className="h-8 text-xs font-black bg-rose-600 hover:bg-rose-700 text-white"
                    >
                      Confirmar Recusa do Documento
                    </Button>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
