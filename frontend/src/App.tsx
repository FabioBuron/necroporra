import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  KeyRound,
  Loader2,
  SlidersHorizontal,
} from 'lucide-react';
import type {
  ActiveSection,
  AuthSessionResponse,
  AuthSettings,
  AuthUser,
  BackendStatus,
  CreateEditionInput,
  EditionDetail,
  EditionSummary,
  FilterMode,
  HistoryResponse,
  MobileTab,
  Participant,
  ParticipantInput,
  Pick,
  PickUpdateInput,
  RegisterInput,
  RunSnakeDraftInput,
  ToastMessage,
  ViewMode,
} from './types';
import { api } from './lib/api';
import {
  downloadJsonFile,
  exportEditionToCsv,
  normalizeText,
} from './lib/format';
import {
  formatDraftReminderShare,
  formatEditionStandingsShare,
  formatGlobalStandingsShare,
  shareOrCopyText,
} from './lib/share';
import {
  canAddAnyParticipant,
  canApplyDraftOrder,
  canEditCandidates,
  canEditPickDetails,
  canManageBackupOrReset,
  canManageEditions,
  canManageUsers,
  canScorePick,
  canSelfEnroll,
  isAdmin,
  isAuthenticated,
  isOwnParticipant,
} from './lib/permissions';
import { Navbar } from './components/Navbar';
import { MobileBottomNav } from './components/MobileBottomNav';
import { KpiStrip } from './components/KpiStrip';
import { CaptainConfirmBanner } from './components/CaptainConfirmBanner';
import { DraftHubPanel } from './components/DraftHubPanel';
import { ActionToolbar } from './components/ActionToolbar';
import { PicksMatrixTable } from './components/PicksMatrixTable';
import { ParticipantCardsGrid } from './components/ParticipantCardsGrid';
import { RulesPanel } from './components/RulesPanel';
import { StandingsPanel } from './components/StandingsPanel';
import { PalmaresView } from './components/PalmaresView';
import { ToastStack } from './components/Toast';
import { PickScoreModal } from './components/modals/PickScoreModal';
import { ParticipantModal } from './components/modals/ParticipantModal';
import { CandidatePoolModal } from './components/modals/CandidatePoolModal';
import { DraftResultsModal } from './components/modals/DraftResultsModal';
import { SnakeDraftModal } from './components/modals/SnakeDraftModal';
import { NewEditionModal } from './components/modals/NewEditionModal';
import { BackendSettingsModal } from './components/modals/BackendSettingsModal';
import { DeleteConfirmModal } from './components/modals/DeleteConfirmModal';
import { AuthModal } from './components/modals/AuthModal';
import { AccountModal } from './components/modals/AccountModal';
import { AdminUsersModal } from './components/modals/AdminUsersModal';
import { PlayerDossierModal } from './components/modals/PlayerDossierModal';

function getInitialViewMode(): ViewMode {
  if (typeof window !== 'undefined' && window.innerWidth < 768) {
    return 'cards';
  }
  return 'table';
}

export default function App() {
  const [backendStatus, setBackendStatus] = useState<BackendStatus>(() =>
    api.getStatus(),
  );
  const [pendingApiUrl, setPendingApiUrl] = useState<string | null>(() =>
    api.getPendingApiUrl(),
  );
  const [booting, setBooting] = useState(true);
  const [editions, setEditions] = useState<EditionSummary[]>([]);
  const [activeSection, setActiveSection] = useState<ActiveSection>({
    kind: 'edition',
    year: 0,
  });
  const [mobileTab, setMobileTab] = useState<MobileTab>('picks');
  const [editionDetail, setEditionDetail] = useState<EditionDetail | null>(null);
  const [historyData, setHistoryData] = useState<HistoryResponse | null>(null);
  const [loadingSection, setLoadingSection] = useState(false);

  // Auth state (public view works with currentUser === null)
  const [currentUser, setCurrentUser] = useState<AuthUser | null>(null);
  const [activeSessionsCount, setActiveSessionsCount] = useState<number | null>(
    null,
  );
  const currentUserRef = useRef<AuthUser | null>(null);
  currentUserRef.current = currentUser;

  // Filters & view state
  const [searchQuery, setSearchQuery] = useState('');
  const [filterMode, setFilterMode] = useState<FilterMode>('all');
  const [viewMode, setViewMode] = useState<ViewMode>(getInitialViewMode);
  const [highlightedParticipantId, setHighlightedParticipantId] = useState<
    number | null
  >(null);

  // Modals
  const [scoringTarget, setScoringTarget] = useState<{
    participant: Participant;
    pick: Pick;
  } | null>(null);
  const [participantModalState, setParticipantModalState] = useState<{
    open: boolean;
    participant: Participant | null;
    lockedName?: string | null;
  }>({ open: false, participant: null, lockedName: null });
  const [candidatePoolTarget, setCandidatePoolTarget] =
    useState<Participant | null>(null);
  const [draftResultsOpen, setDraftResultsOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Participant | null>(null);
  const [draftModalOpen, setDraftModalOpen] = useState(false);
  const [newEditionModalOpen, setNewEditionModalOpen] = useState(false);
  const [backendModalOpen, setBackendModalOpen] = useState(false);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [accountModalOpen, setAccountModalOpen] = useState(false);
  const [adminUsersModalOpen, setAdminUsersModalOpen] = useState(false);
  const [dossierPlayerName, setDossierPlayerName] = useState<string | null>(
    null,
  );

  // Toasts
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const pushToast = useCallback(
    (tone: ToastMessage['tone'], title: string, description?: string) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [...prev, { id, tone, title, description }]);
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 4200);
    },
    [],
  );

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  // Clear expired session gracefully if backend returns 401
  useEffect(() => {
    api.setUnauthorizedHandler(() => {
      const wasLoggedIn = Boolean(currentUserRef.current);
      setCurrentUser(null);
      setActiveSessionsCount(null);
      setAccountModalOpen(false);
      setAdminUsersModalOpen(false);
      setNewEditionModalOpen(false);
      setCandidatePoolTarget(null);
      setDeleteTarget(null);
      if (wasLoggedIn) {
        pushToast(
          'warning',
          'Sesión expirada',
          'Vuelve a iniciar sesión para continuar editando.',
        );
      }
    });
    return () => {
      api.setUnauthorizedHandler(null);
    };
  }, [pushToast]);

  const hydrateSession = useCallback(async (status: BackendStatus) => {
    if (status.mode !== 'live') {
      setCurrentUser(null);
      setActiveSessionsCount(null);
      return;
    }
    if (!api.getAuthToken()) {
      setCurrentUser(null);
      setActiveSessionsCount(null);
      return;
    }
    try {
      const me = await api.getMe();
      setCurrentUser(me.user);
      setActiveSessionsCount(me.activeSessionsCount);
    } catch {
      setCurrentUser(null);
      setActiveSessionsCount(null);
    }
  }, []);

  const loadSectionData = useCallback(
    async (section: ActiveSection) => {
      setLoadingSection(true);
      try {
        const list = await api.getEditions();
        setEditions(list);

        if (section.kind === 'history') {
          const hist = await api.getHistory();
          setHistoryData(hist);
        } else {
          if (list.length === 0) {
            setEditionDetail(null);
            return;
          }
          const targetYear =
            section.year > 0 && list.some((e) => e.year === section.year)
              ? section.year
              : list[0].year;
          if (targetYear !== section.year) {
            setActiveSection({ kind: 'edition', year: targetYear });
          }
          const [detail, hist] = await Promise.all([
            api.getEdition(targetYear),
            api.getHistory().catch(() => null),
          ]);
          setEditionDetail(detail);
          if (hist) setHistoryData(hist);
        }
      } catch (err) {
        pushToast(
          'error',
          'Error cargando datos',
          err instanceof Error ? err.message : 'Inténtalo de nuevo.',
        );
      } finally {
        setLoadingSection(false);
      }
    },
    [pushToast],
  );

  // Initial boot: probe backend health -> load latest edition publicly + restore optional session
  useEffect(() => {
    let active = true;
    (async () => {
      const status = await api.init();
      if (!active) return;
      setBackendStatus(status);
      await Promise.all([
        loadSectionData({ kind: 'edition', year: 0 }),
        hydrateSession(status),
      ]);
      if (active) setBooting(false);
    })();
    return () => {
      active = false;
    };
  }, [loadSectionData, hydrateSession]);

  // Known participant names for registration & admin user creation
  const knownParticipantNames = useMemo(() => {
    const names = new Set<string>();
    if (editionDetail) {
      for (const p of editionDetail.participants) {
        if (p.name.trim()) names.add(p.name.trim());
      }
    }
    if (historyData) {
      for (const entry of historyData.allTimeLeaderboard) {
        if (entry.canonicalName.trim()) names.add(entry.canonicalName.trim());
      }
    }
    return Array.from(names).sort((a, b) => a.localeCompare(b, 'es'));
  }, [editionDetail, historyData]);

  // Filtered participants for the active edition
  const { filteredParticipants, matchSummary } = useMemo(() => {
    if (!editionDetail) {
      return { filteredParticipants: [] as Participant[], matchSummary: null };
    }
    const q = normalizeText(searchQuery);
    let pickMatchesCount = 0;

    const filtered = editionDetail.participants.filter((participant) => {
      if (filterMode === 'scored' && participant.totalPoints <= 0) {
        return false;
      }
      if (!q) return true;

      const nameMatches = normalizeText(participant.name).includes(q);
      const matchingPicks = participant.picks.filter(
        (pk) => pk.name.trim() && normalizeText(pk.name).includes(q),
      );
      pickMatchesCount += matchingPicks.length;
      return nameMatches || matchingPicks.length > 0;
    });

    let summary: string | null = null;
    if (q) {
      if (filtered.length === 0) {
        summary = 'Sin coincidencias';
      } else if (pickMatchesCount > 0) {
        summary = `${filtered.length} ${
          filtered.length === 1 ? 'jugador' : 'jugadores'
        } · ${pickMatchesCount} ${pickMatchesCount === 1 ? 'pick' : 'picks'}`;
      } else {
        summary = `${filtered.length} ${
          filtered.length === 1 ? 'coincidencia' : 'coincidencias'
        }`;
      }
    } else if (filterMode === 'scored') {
      summary = `${filtered.length} con puntos`;
    }

    return { filteredParticipants: filtered, matchSummary: summary };
  }, [editionDetail, searchQuery, filterMode]);

  // Auth handlers
  async function handleLogin(
    username: string,
    password: string,
  ): Promise<AuthSessionResponse> {
    const session = await api.login(username, password);
    setCurrentUser(session.user);
    setActiveSessionsCount(1);
    // Refresh current edition so private candidate pools become visible to owner/admin
    if (activeSection.kind === 'edition' && editionDetail) {
      void api
        .getEdition(editionDetail.year)
        .then(setEditionDetail)
        .catch(() => {});
    }
    pushToast(
      'success',
      `Bienvenido, ${session.user.displayName}`,
      session.user.role === 'admin'
        ? 'Sesión de administrador iniciada.'
        : session.user.participantName
          ? `Equipo vinculado: ${session.user.participantName}.`
          : 'Sesión de participante iniciada.',
    );
    return session;
  }

  async function handleRegister(
    input: RegisterInput,
  ): Promise<AuthSessionResponse> {
    const session = await api.register(input);
    setCurrentUser(session.user);
    setActiveSessionsCount(1);
    if (activeSection.kind === 'edition' && editionDetail) {
      void api
        .getEdition(editionDetail.year)
        .then(setEditionDetail)
        .catch(() => {});
    }
    pushToast(
      'success',
      `Cuenta creada para ${session.user.displayName}`,
      `Ya puedes gestionar tus picks como ${session.user.participantName ?? session.user.displayName}.`,
    );
    return session;
  }

  async function handleOpenAccountModal() {
    setAccountModalOpen(true);
    if (backendStatus.mode === 'live' && api.getAuthToken()) {
      try {
        const me = await api.getMe();
        setCurrentUser(me.user);
        setActiveSessionsCount(me.activeSessionsCount);
      } catch {
        // Unauthorized handler clears session if expired
      }
    }
  }

  async function handleChangePassword(
    currentPassword: string,
    newPassword: string,
  ): Promise<void> {
    const updatedUser = await api.changePassword(currentPassword, newPassword);
    setCurrentUser(updatedUser);
    setActiveSessionsCount(1);
    pushToast(
      'success',
      'Contraseña actualizada',
      'Se han cerrado el resto de sesiones activas.',
    );
  }

  async function handleLogout(): Promise<void> {
    await api.logout();
    setCurrentUser(null);
    setActiveSessionsCount(null);
    setAdminUsersModalOpen(false);
    setCandidatePoolTarget(null);
    if (activeSection.kind === 'edition' && editionDetail) {
      void api
        .getEdition(editionDetail.year)
        .then(setEditionDetail)
        .catch(() => {});
    }
    pushToast('info', 'Sesión cerrada', 'Sigues viendo los datos en modo público.');
  }

  async function handleLogoutAll(): Promise<void> {
    await api.logoutAll();
    setCurrentUser(null);
    setActiveSessionsCount(null);
    setAdminUsersModalOpen(false);
    setCandidatePoolTarget(null);
    if (activeSection.kind === 'edition' && editionDetail) {
      void api
        .getEdition(editionDetail.year)
        .then(setEditionDetail)
        .catch(() => {});
    }
    pushToast(
      'info',
      'Todas las sesiones cerradas',
      'Vuelve a iniciar sesión cuando quieras editar.',
    );
  }

  function handleAuthSettingsUpdated(settings: AuthSettings) {
    setBackendStatus((prev) => ({
      ...prev,
      registrationEnabled: settings.registrationEnabled,
    }));
  }

  // Competition navigation & mutation handlers
  async function handleSelectEdition(year: number) {
    setSearchQuery('');
    setFilterMode('all');
    const targetSummary = editions.find((e) => e.year === year);
    if (activeSection.kind === 'history' || targetSummary?.status === 'draft') {
      setMobileTab('picks');
    }
    const next: ActiveSection = { kind: 'edition', year };
    setActiveSection(next);
    await loadSectionData(next);
  }

  async function handleSelectHistory() {
    setMobileTab('history');
    const next: ActiveSection = { kind: 'history' };
    setActiveSection(next);
    await loadSectionData(next);
  }

  async function handleSelectMobileTab(tab: MobileTab) {
    if (tab === 'history') {
      await handleSelectHistory();
      return;
    }
    setMobileTab(tab);
    if (activeSection.kind === 'history') {
      const targetYear = editionDetail?.year ?? editions[0]?.year ?? 0;
      const next: ActiveSection = { kind: 'edition', year: targetYear };
      setActiveSection(next);
      if (!editionDetail) {
        await loadSectionData(next);
      }
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  async function handleSavePick(pickId: number, payload: PickUpdateInput) {
    if (!editionDetail) return;
    const updated = await api.updatePick(editionDetail.year, pickId, payload);
    setEditionDetail(updated);
    const [edList, hist] = await Promise.all([
      api.getEditions(),
      api.getHistory().catch(() => null),
    ]);
    setEditions(edList);
    if (hist) setHistoryData(hist);
    pushToast(
      'success',
      payload.isDeceased ? 'Fallecimiento registrado' : 'Pick actualizado',
      payload.isDeceased
        ? `${payload.name || 'Pick'} confirmado (+${payload.points ?? 0} pts base).`
        : 'Cambios guardados en el cuadro.',
    );
  }

  async function handleSaveParticipant(
    payload: ParticipantInput,
    existingId: number | null,
  ) {
    if (!editionDetail) return;
    const updated = existingId
      ? await api.updateParticipant(editionDetail.year, existingId, payload)
      : await api.createParticipant(editionDetail.year, payload);
    setEditionDetail(updated);
    const [edList, hist] = await Promise.all([
      api.getEditions(),
      api.getHistory().catch(() => null),
    ]);
    setEditions(edList);
    if (hist) setHistoryData(hist);
    pushToast(
      'success',
      existingId ? 'Participante actualizado' : 'Participante añadido',
      `${payload.name} guardado en la edición ${editionDetail.year}.`,
    );
  }

  async function handleSaveCandidatePool(
    participantId: number,
    candidates: string[],
    provisionalCaptain: string,
  ) {
    if (!editionDetail) return;
    const updated = await api.updateCandidatePool(
      participantId,
      candidates,
      provisionalCaptain,
    );
    setEditionDetail(updated);
    setEditions(await api.getEditions());
    const required =
      updated.draftReadiness?.requiredCandidates ||
      updated.rules.candidatePoolSize ||
      15;
    pushToast(
      'success',
      candidates.length >= required
        ? `¡Lista completa (${candidates.length}/${required})!`
        : `Candidatos guardados (${candidates.length}/${required})`,
      provisionalCaptain
        ? `Capitán provisional: ${provisionalCaptain}. Podrás confirmarlo tras el sorteo.`
        : candidates.length >= required
          ? 'Ya estás listo para el sorteo serpiente.'
          : `Aún puedes completar los ${required - candidates.length} restantes antes del sorteo.`,
    );
  }

  async function handleConfirmCaptain(
    participantId: number,
    captainSlot: number,
  ) {
    if (!editionDetail) return;
    try {
      const updated = await api.confirmCaptain(participantId, captainSlot);
      setEditionDetail(updated);
      setEditions(await api.getEditions());
      const p = updated.participants.find((item) => item.id === participantId);
      pushToast(
        'success',
        'Capitán definitivo confirmado',
        p?.captainName
          ? `${p.captainName} puntuará ×2 esta temporada.`
          : 'Capitán actualizado.',
      );
    } catch (err) {
      pushToast(
        'error',
        'No se pudo confirmar el capitán',
        err instanceof Error ? err.message : 'Error inesperado.',
      );
    }
  }

  async function handleRunSnakeDraft(options?: RunSnakeDraftInput) {
    if (!editionDetail) return;
    try {
      const updated = await api.runSnakeDraft(editionDetail.year, options);
      setEditionDetail(updated);
      setEditions(await api.getEditions());
      if (updated.draftLog) {
        setDraftResultsOpen(true);
      }
      pushToast(
        'success',
        `¡Sorteo Serpiente ${updated.year} ejecutado!`,
        updated.draftLog
          ? `${updated.draftLog.totalCollisionsSkipped} colisiones resueltas automáticamente.`
          : 'Picks repartidos y edición activada.',
      );
    } catch (err) {
      pushToast(
        'error',
        'No se pudo ejecutar el sorteo',
        err instanceof Error ? err.message : 'Error inesperado.',
      );
    }
  }

  async function handleReopenDraft() {
    if (!editionDetail) return;
    try {
      const updated = await api.reopenDraft(editionDetail.year);
      setEditionDetail(updated);
      setEditions(await api.getEditions());
      pushToast(
        'info',
        `Fase de draft reabierta (${updated.year})`,
        'Las listas de 15 candidatos vuelven a estar editables.',
      );
    } catch (err) {
      pushToast(
        'error',
        'No se pudo reabrir el draft',
        err instanceof Error ? err.message : 'Error inesperado.',
      );
    }
  }

  async function handleDeleteParticipant(participantId: number) {
    if (!editionDetail) return;
    try {
      const updated = await api.deleteParticipant(
        editionDetail.year,
        participantId,
      );
      setEditionDetail(updated);
      setEditions(await api.getEditions());
      pushToast('info', 'Participante eliminado', 'Clasificación actualizada.');
    } catch (err) {
      pushToast(
        'error',
        'No se pudo eliminar',
        err instanceof Error ? err.message : 'Error inesperado.',
      );
    }
  }

  async function handleApplyDraftOrder(participantIds: number[]) {
    if (!editionDetail) return;
    try {
      const updated = await api.reorderParticipants(
        editionDetail.year,
        participantIds,
      );
      setEditionDetail(updated);
      pushToast(
        'success',
        'Orden de draft aplicado',
        'La tabla ahora refleja el resultado del sorteo serpiente.',
      );
    } catch (err) {
      pushToast(
        'error',
        'No se pudo aplicar el orden',
        err instanceof Error ? err.message : 'Error inesperado.',
      );
    }
  }

  async function handleCreateEdition(input: CreateEditionInput) {
    const created = await api.createEdition(input);
    const list = await api.getEditions();
    setEditions(list);
    setActiveSection({ kind: 'edition', year: created.year });
    setMobileTab('picks');
    setEditionDetail(created);
    setSearchQuery('');
    setFilterMode('all');
    const importedNote = input.copyParticipantsFromYear
      ? ` · ${created.participants.length} participantes importados`
      : '';
    pushToast(
      'success',
      `Edición ${created.year} creada`,
      `${
        created.status === 'draft'
          ? 'Fase de draft (15 candidatos) abierta'
          : 'Edición activa lista'
      }${importedNote}.`,
    );
  }

  async function handleToggleEditionStatus() {
    if (!editionDetail || !canManageEditions(currentUser)) return;
    try {
      const nextStatus =
        editionDetail.status === 'active' ? 'finished' : 'active';
      const updated = await api.updateEditionStatus(
        editionDetail.year,
        nextStatus,
      );
      setEditionDetail(updated);
      setEditions(await api.getEditions());
      pushToast(
        'info',
        nextStatus === 'finished'
          ? `Edición ${editionDetail.year} finalizada`
          : `Edición ${editionDetail.year} reabierta`,
        nextStatus === 'finished'
          ? 'El campeón ya figura oficialmente en el Palmarés.'
          : 'La temporada vuelve a figurar como en curso.',
      );
    } catch (err) {
      pushToast(
        'error',
        'No se pudo cambiar el estado',
        err instanceof Error ? err.message : 'Error inesperado.',
      );
    }
  }

  function handleHighlightParticipant(participantId: number) {
    if (mobileTab !== 'picks') {
      setMobileTab('picks');
    }
    if (searchQuery) setSearchQuery('');
    if (filterMode === 'scored') {
      const target = editionDetail?.participants.find(
        (p) => p.id === participantId,
      );
      if (target && target.totalPoints <= 0) {
        setFilterMode('all');
      }
    }

    setHighlightedParticipantId(participantId);
    requestAnimationFrame(() => {
      setTimeout(() => {
        const el = document.getElementById(`participant-row-${participantId}`);
        if (el) {
          el.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
      }, 60);
    });
    setTimeout(() => {
      setHighlightedParticipantId((curr) =>
        curr === participantId ? null : curr,
      );
    }, 2000);
  }

  function handleOpenPlayerDossier(canonicalName: string) {
    if (historyData?.funStats?.playerDossiers?.[canonicalName]) {
      setDossierPlayerName(canonicalName);
    }
  }

  function getSharePageUrl(): string {
    if (typeof window === 'undefined') return '';
    return `${window.location.origin}${window.location.pathname}`;
  }

  async function handleShareStandings(scope: 'edition' | 'global') {
    const pageUrl = getSharePageUrl();
    let title: string;
    let text: string;

    if (scope === 'global') {
      title = 'Necroporra — Clasificación Global';
      text = formatGlobalStandingsShare(
        historyData?.allTimeLeaderboard ?? [],
        historyData?.champions.length ?? editions.length,
        pageUrl,
      );
    } else {
      if (!editionDetail) return;
      title = `Necroporra ${editionDetail.year} — Clasificación`;
      text = formatEditionStandingsShare(editionDetail, pageUrl);
    }

    try {
      const outcome = await shareOrCopyText({ title, text });
      if (outcome !== 'cancelled') {
        pushToast(
          'success',
          outcome === 'shared' ? 'Compartido' : 'Resumen copiado para WhatsApp',
        );
      }
    } catch {
      pushToast('error', 'No se pudo compartir el resumen');
    }
  }

  async function handleShareDraftReminder() {
    if (!editionDetail) return;
    const pageUrl = getSharePageUrl();
    const title = `Necroporra ${editionDetail.year} — Faltan candidatos`;
    const text = formatDraftReminderShare(editionDetail, pageUrl);

    try {
      const outcome = await shareOrCopyText({ title, text });
      if (outcome !== 'cancelled') {
        pushToast(
          'success',
          outcome === 'shared'
            ? 'Compartido'
            : 'Recordatorio copiado para WhatsApp',
        );
      }
    } catch {
      pushToast('error', 'No se pudo copiar el recordatorio');
    }
  }

  const handleLoadRegistrationOptions = useCallback(async () => {
    const res = await api.getRegistrationOptions();
    return res.participants;
  }, []);

  async function handleTestAndConnect(url: string): Promise<BackendStatus> {
    const next = await api.connect(url);
    setPendingApiUrl(null);
    setBackendStatus(next);
    await Promise.all([loadSectionData(activeSection), hydrateSession(next)]);
    if (next.mode === 'live') {
      pushToast(
        'success',
        'Conectado al backend',
        `${next.apiUrl} (${next.latencyMs ?? 1} ms)`,
      );
    } else {
      pushToast(
        'warning',
        'Backend no disponible',
        'Seguimos en modo consulta local hasta que el servidor responda.',
      );
    }
    return next;
  }

  function handleDismissPendingApiUrl() {
    api.dismissPendingApiUrl();
    setPendingApiUrl(null);
  }

  async function handleResetBackendUrl(): Promise<BackendStatus> {
    const next = await api.resetToDefaultUrl();
    setPendingApiUrl(null);
    setBackendStatus(next);
    await Promise.all([loadSectionData(activeSection), hydrateSession(next)]);
    pushToast(
      next.mode === 'live' ? 'success' : 'info',
      'URL restablecida a localhost:3001',
      next.mode === 'live'
        ? 'Conexión local activa.'
        : 'Modo lectura local activo hasta que arranques el servidor.',
    );
    return next;
  }

  async function handleDownloadBackup() {
    try {
      const data = await api.exportBackup();
      const dateStamp = new Date().toISOString().slice(0, 10);
      downloadJsonFile(`necroporra-backup-${dateStamp}.json`, data);
      pushToast('success', 'Copia JSON descargada');
    } catch (err) {
      pushToast(
        'error',
        'No se pudo descargar la copia',
        err instanceof Error ? err.message : 'Error inesperado.',
      );
    }
  }

  async function handleRestoreOriginalSeed() {
    try {
      await api.resetData();
      await loadSectionData(activeSection);
      pushToast(
        'success',
        'Datos originales restaurados',
        'Se han cargado los datos oficiales 2024–2026.',
      );
    } catch (err) {
      pushToast(
        'error',
        'No se pudo restaurar',
        err instanceof Error ? err.message : 'Error inesperado.',
      );
    }
  }

  const userIsAdmin = isAdmin(currentUser);
  const userIsAuthenticated = isAuthenticated(currentUser);
  const showDefaultAdminPasswordBanner =
    userIsAdmin && Boolean(currentUser?.mustChangePassword);

  const ownParticipant = editionDetail
    ? editionDetail.participants.find((p) => isOwnParticipant(currentUser, p)) ??
      null
    : null;
  const requiredCandidates =
    editionDetail?.draftReadiness?.requiredCandidates ||
    editionDetail?.rules.candidatePoolSize ||
    15;
  const canEditOwnDraftPool = Boolean(
    editionDetail &&
      editionDetail.status === 'draft' &&
      ownParticipant &&
      canEditCandidates(currentUser, ownParticipant, editionDetail),
  );
  const ownCandidatesCtaLabel =
    canEditOwnDraftPool && ownParticipant
      ? ownParticipant.candidatePoolCount > 0
        ? `Editar mis ${requiredCandidates} (${ownParticipant.candidatePoolCount}/${requiredCandidates})`
        : `Elegir mis ${requiredCandidates}`
      : null;

  const effectiveMobileTab: MobileTab =
    activeSection.kind === 'history' ? 'history' : mobileTab;

  return (
    <div className="flex min-h-screen flex-col">
      <Navbar
        editions={editions}
        activeSection={activeSection}
        backendStatus={backendStatus}
        currentUser={currentUser}
        onSelectEdition={handleSelectEdition}
        onSelectHistory={handleSelectHistory}
        onOpenNewEdition={() => setNewEditionModalOpen(true)}
        onOpenBackendSettings={() => setBackendModalOpen(true)}
        onOpenAuth={() => setAuthModalOpen(true)}
        onOpenAccount={() => void handleOpenAccountModal()}
        onOpenAdminUsers={() => setAdminUsersModalOpen(true)}
      />

      <main className="mx-auto w-full max-w-[1640px] flex-1 px-4 pb-24 pt-3.5 sm:px-6 sm:pt-6 md:pb-16 lg:px-8">
        {/* Pending External ?api= Confirmation Banner */}
        {pendingApiUrl && (
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-400/35 bg-gradient-to-r from-amber-500/15 via-amber-500/[0.08] to-[#111218] px-4 py-3 text-xs text-amber-100 sm:mb-5">
            <div className="flex items-center gap-2.5">
              <AlertTriangle className="h-4 w-4 shrink-0 text-amber-400" />
              <span>
                Este enlace quiere conectar con el servidor{' '}
                <code className="rounded bg-black/30 px-1.5 py-0.5 font-mono text-amber-200">
                  {pendingApiUrl}
                </code>
                . ¿Confiar y conectar?
              </span>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <button
                type="button"
                onClick={handleDismissPendingApiUrl}
                className="rounded-lg border border-white/15 px-3 py-1.5 text-xs font-medium text-zinc-200 transition hover:bg-white/[0.06]"
              >
                Ignorar
              </button>
              <button
                type="button"
                onClick={() => void handleTestAndConnect(pendingApiUrl)}
                className="rounded-lg bg-amber-400 px-3 py-1.5 text-xs font-semibold text-[#0a0a0d] transition hover:brightness-110"
              >
                Conectar
              </button>
            </div>
          </div>
        )}

        {/* Non-blocking Admin Initial Password Security Banner */}
        {showDefaultAdminPasswordBanner && (
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-400/35 bg-gradient-to-r from-amber-500/15 via-amber-500/[0.08] to-[#111218] px-4 py-3 text-xs text-amber-100 sm:mb-5">
            <div className="flex items-center gap-2.5">
              <AlertTriangle className="h-4 w-4 shrink-0 text-amber-400" />
              <span>
                Estás usando la contraseña inicial de administrador. Por
                seguridad, cámbiala ahora.
              </span>
            </div>
            <button
              type="button"
              onClick={() => void handleOpenAccountModal()}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-amber-400 px-3 py-1.5 text-xs font-semibold text-[#0a0a0d] transition hover:brightness-110"
            >
              <KeyRound className="h-3.5 w-3.5" />
              <span>Cambiar contraseña</span>
            </button>
          </div>
        )}

        {booting || (loadingSection && !editionDetail && !historyData) ? (
          <div className="flex flex-col items-center justify-center gap-3 py-28 text-zinc-400">
            <Loader2 className="h-7 w-7 animate-spin text-[#e5b869]" />
            <p className="text-sm">Preparando el cuadro oficial...</p>
          </div>
        ) : activeSection.kind === 'history' && historyData ? (
          <PalmaresView
            history={historyData}
            onSelectEdition={handleSelectEdition}
            onSelectPlayer={handleOpenPlayerDossier}
          />
        ) : editionDetail ? (
          <div className="space-y-5 md:space-y-6">
            {/* Mobile Dedicated Views for Standings & Rules tabs (< md) */}
            {effectiveMobileTab === 'standings' && (
              <div className="space-y-4 md:hidden">
                <StandingsPanel
                  year={editionDetail.year}
                  status={editionDetail.status}
                  standings={editionDetail.standings}
                  globalLeaderboard={historyData?.allTimeLeaderboard ?? []}
                  editionsCount={historyData?.champions.length ?? editions.length}
                  onSelectParticipant={handleHighlightParticipant}
                  onSelectGlobalPlayer={handleOpenPlayerDossier}
                  onShareStandings={(scope) => void handleShareStandings(scope)}
                  showPodium
                />
              </div>
            )}

            {effectiveMobileTab === 'rules' && (
              <div className="space-y-4 md:hidden">
                <RulesPanel edition={editionDetail} />
              </div>
            )}

            {/* Main Edition Workspace (always visible on md+, visible on mobile when tab === 'picks') */}
            <div
              className={
                effectiveMobileTab === 'picks'
                  ? 'space-y-4 md:space-y-6'
                  : 'hidden md:block md:space-y-6'
              }
            >
              {/* Hero + KPI Strip */}
              <KpiStrip
                edition={editionDetail}
                canManageEdition={canManageEditions(currentUser)}
                onToggleStatus={handleToggleEditionStatus}
                onSelectLeader={() => setMobileTab('standings')}
              />

              {/* Draft Hub (unified screen in 'draft', compact Acta/Reopen bar in 'active') */}
              <DraftHubPanel
                edition={editionDetail}
                currentUser={currentUser}
                onEditCandidates={(participant) =>
                  setCandidatePoolTarget(participant)
                }
                onAddParticipant={() =>
                  setParticipantModalState({
                    open: true,
                    participant: null,
                    lockedName: null,
                  })
                }
                onSelfEnroll={() =>
                  setParticipantModalState({
                    open: true,
                    participant: null,
                    lockedName: currentUser?.participantName ?? null,
                  })
                }
                onOpenAuth={() => setAuthModalOpen(true)}
                onRunDraft={handleRunSnakeDraft}
                onReopenDraft={handleReopenDraft}
                onOpenDraftResults={() => setDraftResultsOpen(true)}
                onEditParticipant={(participant) =>
                  setParticipantModalState({
                    open: true,
                    participant,
                    lockedName: userIsAdmin
                      ? null
                      : currentUser?.participantName ?? participant.name,
                  })
                }
                onDeleteParticipant={(participant) =>
                  setDeleteTarget(participant)
                }
                onShareDraftReminder={() => void handleShareDraftReminder()}
              />

              {/* Post-draft 1-tap final Captain selector for own team when still provisional */}
              {editionDetail.status === 'active' &&
                ownParticipant &&
                ownParticipant.captainConfirmed === false &&
                ownParticipant.hitsCount === 0 && (
                  <CaptainConfirmBanner
                    key={`${editionDetail.year}-${ownParticipant.id}`}
                    participant={ownParticipant}
                    onConfirmCaptain={handleConfirmCaptain}
                  />
                )}

              {/* In 'draft' mode, DraftHubPanel is the single unified screen (no redundant toolbar or empty 88-cell matrix/cards) */}
              {editionDetail.status !== 'draft' && (
                <>
                  {/* Toolbar */}
                  <ActionToolbar
                    searchQuery={searchQuery}
                    onSearchChange={setSearchQuery}
                    matchSummary={matchSummary}
                    filterMode={filterMode}
                    onFilterChange={setFilterMode}
                    viewMode={viewMode}
                    onViewModeChange={setViewMode}
                    onAddParticipant={() =>
                      setParticipantModalState({
                        open: true,
                        participant: null,
                        lockedName: null,
                      })
                    }
                    onSelfEnroll={() =>
                      setParticipantModalState({
                        open: true,
                        participant: null,
                        lockedName: currentUser?.participantName ?? null,
                      })
                    }
                    onOpenAuth={() => setAuthModalOpen(true)}
                    onOpenSnakeDraft={() => setDraftModalOpen(true)}
                    onExportCsv={() => {
                      exportEditionToCsv(editionDetail);
                      pushToast(
                        'success',
                        `CSV ${editionDetail.year} exportado`,
                        'Compatible con Excel y Google Sheets.',
                      );
                    }}
                    onEditOwnCandidates={
                      canEditOwnDraftPool && ownParticipant
                        ? () => setCandidatePoolTarget(ownParticipant)
                        : undefined
                    }
                    ownCandidatesLabel={ownCandidatesCtaLabel}
                    canDraft={editionDetail.participants.length >= 2}
                    isAuthenticated={userIsAuthenticated}
                    canAddParticipant={canAddAnyParticipant(currentUser)}
                    canSelfEnroll={canSelfEnroll(currentUser, editionDetail)}
                    canManageEdition={canManageEditions(currentUser)}
                    editionStatus={editionDetail.status}
                    onToggleEditionStatus={handleToggleEditionStatus}
                  />

                  {/* Section 1: Main Picks Matrix (Table or Progressive-Disclosure Cards) */}
                  {viewMode === 'table' ? (
                    <PicksMatrixTable
                      edition={editionDetail}
                      participants={filteredParticipants}
                      picksCount={editionDetail.rules.picksCount || 8}
                      searchQuery={searchQuery}
                      highlightedParticipantId={highlightedParticipantId}
                      currentUser={currentUser}
                      onClickPick={(participant, pick) =>
                        setScoringTarget({ participant, pick })
                      }
                      onEditParticipant={(participant) =>
                        setParticipantModalState({
                          open: true,
                          participant,
                          lockedName: userIsAdmin
                            ? null
                            : currentUser?.participantName ?? participant.name,
                        })
                      }
                      onDeleteParticipant={(participant) =>
                        setDeleteTarget(participant)
                      }
                    />
                  ) : (
                    <ParticipantCardsGrid
                      edition={editionDetail}
                      participants={filteredParticipants}
                      standings={editionDetail.standings}
                      searchQuery={searchQuery}
                      highlightedParticipantId={highlightedParticipantId}
                      currentUser={currentUser}
                      onClickPick={(participant, pick) =>
                        setScoringTarget({ participant, pick })
                      }
                      onEditParticipant={(participant) =>
                        setParticipantModalState({
                          open: true,
                          participant,
                          lockedName: userIsAdmin
                            ? null
                            : currentUser?.participantName ?? participant.name,
                        })
                      }
                      onEditCandidates={(participant) =>
                        setCandidatePoolTarget(participant)
                      }
                      onDeleteParticipant={(participant) =>
                        setDeleteTarget(participant)
                      }
                    />
                  )}
                </>
              )}
            </div>

            {/* Section 2 & 3 Side-by-Side Below the Matrix (Desktop md+ Exact Google Sheet Layout!) */}
            <div className="hidden items-start gap-6 md:grid md:grid-cols-1 lg:grid-cols-12">
              <div className="lg:col-span-8">
                <RulesPanel edition={editionDetail} />
              </div>
              <div className="lg:col-span-4">
                <StandingsPanel
                  year={editionDetail.year}
                  status={editionDetail.status}
                  standings={editionDetail.standings}
                  globalLeaderboard={historyData?.allTimeLeaderboard ?? []}
                  editionsCount={historyData?.champions.length ?? editions.length}
                  onSelectParticipant={handleHighlightParticipant}
                  onSelectGlobalPlayer={handleOpenPlayerDossier}
                  onShareStandings={(scope) => void handleShareStandings(scope)}
                />
              </div>
            </div>
          </div>
        ) : null}
      </main>

      {/* Subtle Editorial Footer (Desktop md+; mobile uses sleek bottom nav) */}
      <footer className="mt-10 hidden border-t border-white/[0.06] bg-[#09090c]/80 py-5 md:block">
        <div className="mx-auto flex max-w-[1640px] flex-wrap items-center justify-between gap-3 px-4 text-xs text-zinc-500 sm:px-6 lg:px-8">
          <p>
            <span className="font-display font-semibold tracking-wider text-zinc-300">
              NECROPORRA
            </span>{' '}
            · Humor negro responsable entre amigos · Confirmación obligatoria en
            prensa oficial.
          </p>
          <button
            type="button"
            onClick={() => setBackendModalOpen(true)}
            className="inline-flex items-center gap-1.5 text-zinc-400 transition hover:text-[#e5b869]"
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
            <span>
              {backendStatus.mode === 'live'
                ? `Sincronizado con ${backendStatus.apiUrl}`
                : 'Modo consulta local · Configurar servidor'}
            </span>
          </button>
        </div>
      </footer>

      {/* Sticky Mobile Bottom Navigation Bar */}
      <MobileBottomNav
        activeTab={effectiveMobileTab}
        editionStatus={editionDetail?.status ?? null}
        draftMissingCount={editionDetail?.draftReadiness?.missingCount ?? 0}
        onSelectTab={(tab) => void handleSelectMobileTab(tab)}
      />

      {/* Modals */}
      {scoringTarget && editionDetail && (
        <PickScoreModal
          participant={scoringTarget.participant}
          pick={scoringTarget.pick}
          brackets={editionDetail.rules.scoringBrackets}
          canEditPickDetails={canEditPickDetails(
            currentUser,
            scoringTarget.participant,
            editionDetail,
          )}
          canScorePick={canScorePick(currentUser)}
          isAuthenticated={userIsAuthenticated}
          onClose={() => setScoringTarget(null)}
          onSave={handleSavePick}
          onOpenAuth={() => setAuthModalOpen(true)}
        />
      )}

      {participantModalState.open && editionDetail && (
        <ParticipantModal
          edition={editionDetail}
          participant={participantModalState.participant}
          lockedParticipantName={participantModalState.lockedName}
          isAdmin={userIsAdmin}
          onClose={() =>
            setParticipantModalState({
              open: false,
              participant: null,
              lockedName: null,
            })
          }
          onSave={handleSaveParticipant}
        />
      )}

      {candidatePoolTarget && editionDetail && (
        <CandidatePoolModal
          edition={editionDetail}
          participant={candidatePoolTarget}
          isOwn={isOwnParticipant(currentUser, candidatePoolTarget)}
          onClose={() => setCandidatePoolTarget(null)}
          onSave={handleSaveCandidatePool}
        />
      )}

      {draftResultsOpen && editionDetail?.draftLog && (
        <DraftResultsModal
          year={editionDetail.year}
          draftLog={editionDetail.draftLog}
          onClose={() => setDraftResultsOpen(false)}
        />
      )}

      {deleteTarget && userIsAdmin && (
        <DeleteConfirmModal
          participant={deleteTarget}
          onClose={() => setDeleteTarget(null)}
          onConfirm={handleDeleteParticipant}
        />
      )}

      {draftModalOpen && editionDetail && (
        <SnakeDraftModal
          year={editionDetail.year}
          participants={editionDetail.participants}
          canApplyOrder={canApplyDraftOrder(currentUser)}
          onClose={() => setDraftModalOpen(false)}
          onApplyOrder={handleApplyDraftOrder}
        />
      )}

      {newEditionModalOpen && userIsAdmin && (
        <NewEditionModal
          existingEditions={editions}
          onClose={() => setNewEditionModalOpen(false)}
          onCreate={handleCreateEdition}
        />
      )}

      {backendModalOpen && (
        <BackendSettingsModal
          status={backendStatus}
          canManageMaintenance={canManageBackupOrReset(currentUser)}
          onClose={() => setBackendModalOpen(false)}
          onTestAndConnect={handleTestAndConnect}
          onResetUrl={handleResetBackendUrl}
          onDownloadBackup={handleDownloadBackup}
          onRestoreOriginalSeed={handleRestoreOriginalSeed}
        />
      )}

      {authModalOpen && (
        <AuthModal
          backendStatus={backendStatus}
          knownParticipantNames={knownParticipantNames}
          onClose={() => setAuthModalOpen(false)}
          onLogin={handleLogin}
          onRegister={handleRegister}
          onLoadRegistrationOptions={handleLoadRegistrationOptions}
          onOpenBackendSettings={() => setBackendModalOpen(true)}
        />
      )}

      {accountModalOpen && currentUser && (
        <AccountModal
          user={currentUser}
          activeSessionsCount={activeSessionsCount}
          onClose={() => setAccountModalOpen(false)}
          onChangePassword={handleChangePassword}
          onLogout={handleLogout}
          onLogoutAll={handleLogoutAll}
        />
      )}

      {adminUsersModalOpen && currentUser && canManageUsers(currentUser) && (
        <AdminUsersModal
          currentUser={currentUser}
          knownParticipantNames={knownParticipantNames}
          onClose={() => setAdminUsersModalOpen(false)}
          onSettingsUpdated={handleAuthSettingsUpdated}
          onNotify={pushToast}
        />
      )}

      {dossierPlayerName &&
        historyData?.funStats?.playerDossiers?.[dossierPlayerName] && (
          <PlayerDossierModal
            dossier={historyData.funStats.playerDossiers[dossierPlayerName]}
            memorialFeed={historyData.memorialFeed}
            onSelectEdition={(year) => void handleSelectEdition(year)}
            onClose={() => setDossierPlayerName(null)}
          />
        )}

      <ToastStack toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}
