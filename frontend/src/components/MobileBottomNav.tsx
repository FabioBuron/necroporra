import {
  Award,
  LayoutGrid,
  ListChecks,
  ScrollText,
  Trophy,
} from 'lucide-react';
import type { EditionStatus, MobileTab } from '../types';

interface MobileBottomNavProps {
  activeTab: MobileTab;
  editionStatus: EditionStatus | null;
  draftMissingCount: number;
  onSelectTab: (tab: MobileTab) => void;
}

export function MobileBottomNav({
  activeTab,
  editionStatus,
  draftMissingCount,
  onSelectTab,
}: MobileBottomNavProps) {
  const isDraft = editionStatus === 'draft';
  const showDraftBadge = isDraft && draftMissingCount > 0;

  const tabs: {
    id: MobileTab;
    label: string;
    icon: typeof LayoutGrid;
    badge?: boolean;
  }[] = [
    {
      id: 'picks',
      label: isDraft ? 'Draft' : 'Picks',
      icon: isDraft ? ListChecks : LayoutGrid,
      badge: showDraftBadge,
    },
    {
      id: 'standings',
      label: 'Ranking',
      icon: Award,
    },
    {
      id: 'rules',
      label: 'Reglas',
      icon: ScrollText,
    },
    {
      id: 'history',
      label: 'Palmarés',
      icon: Trophy,
    },
  ];

  return (
    <nav
      aria-label="Navegación principal móvil"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-white/[0.07] bg-[#09090c]/90 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl md:hidden"
    >
      <div className="grid grid-cols-4">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onSelectTab(tab.id)}
              aria-current={isActive ? 'page' : undefined}
              className={`relative flex min-h-[56px] flex-col items-center justify-center gap-1 px-1 py-2 text-[11px] font-medium transition active:scale-95 ${
                isActive
                  ? 'text-[#f3d497]'
                  : 'text-zinc-500 hover:text-zinc-300'
              }`}
            >
              {isActive && (
                <span className="absolute top-0 h-[2px] w-7 rounded-full bg-[#e5b869]" />
              )}
              <span className="relative flex items-center justify-center">
                <Icon
                  className={`h-[19px] w-[19px] transition ${
                    isActive ? 'text-[#e5b869]' : 'text-zinc-500'
                  }`}
                  strokeWidth={isActive ? 2.1 : 1.7}
                />
                {tab.badge && (
                  <span
                    aria-label="Faltan elecciones en el draft"
                    className="absolute -right-1.5 -top-0.5 h-2 w-2 rounded-full bg-amber-400 ring-2 ring-[#09090c]"
                  />
                )}
              </span>
              <span className="truncate leading-none">{tab.label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
