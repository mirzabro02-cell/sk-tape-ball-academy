import { useEffect, useState, type FormEvent } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Eye,
  EyeOff,
  Globe,
  Pencil,
  Plus,
  Save,
  Trash2,
  X,
} from 'lucide-react';
import heroImg from '@/src/assets/images/hero_cricket_academy_1795439223672.jpg';
import lanesImg from '@/src/assets/images/academy_training_lanes_1795439225599.jpg';
import battingImg from '@/src/assets/images/drill_power_batting_1795439224792.jpg';
import paceImg from '@/src/assets/images/drill_pace_bowling_1795439224452.jpg';
import fieldingImg from '@/src/assets/images/drill_fielding_agility_1795439226739.jpg';
import { ABOUT_HERO_GROUND_VISUAL, HERO_STADIUM_VISUAL } from '@/src/assets/branding';
import {
  PUBLIC_PAGE_HERO_DEFINITIONS,
  useAcademyState,
} from '@/src/context/AcademyStateContext';
import { useDocumentTitle } from '@/src/hooks/useDocumentTitle';
import { useScrollLock } from '@/src/hooks/useScrollLock';
import type {
  AdminFacilityItem,
  AdminFaqItem,
  AdminLegalDocument,
  AdminWebsiteContentSection,
  LegalDocumentSlug,
} from '@/src/types/admin';
import { createManagedMedia } from '@/src/types/media';
import { containsUnsafeHtml } from '@/src/utils/validation';
import { AdminPageHeader, AdminStatusBadge } from '@/src/components/admin/AdminPrimitives';
import { ImageManager } from '@/src/components/admin/ImageManager';
import { useAdminToast } from '@/src/components/admin/AdminToastContext';
import { Button } from '@/src/components/ui/Button';
import { Card } from '@/src/components/ui/Card';
import { Input } from '@/src/components/ui/Input';
import { MediaImage } from '@/src/components/ui/MediaImage';
import { Select } from '@/src/components/ui/Select';
import { Textarea } from '@/src/components/ui/Textarea';

const SECTION_TO_PAGE_KEY: Record<string, string> = {
  about: 'about',
  programs: 'programs',
  coaches: 'coaches',
  matches: 'matches',
  achievements: 'achievements',
  gallery: 'gallery',
  facilities: 'facilities',
  admissions: 'admissions',
  schedule: 'schedule',
  fees: 'fees',
  faqs: 'faqs',
  register: 'register',
  blog: 'updates',
  contact: 'contact',
  footer: 'legal',
};

const FACILITY_CATEGORY_OPTIONS: { value: AdminFacilityItem['category']; label: string }[] = [
  { value: 'Ground & Nets', label: 'Ground & Nets' },
  { value: 'Training Equipment', label: 'Training Equipment' },
  { value: 'Fitness & Conditioning', label: 'Fitness & Conditioning' },
  { value: 'Player Amenities', label: 'Player Amenities' },
];

export function AdminWebsiteContentPage() {
  useDocumentTitle('Website Content Management');
  const { showToast } = useAdminToast();
  const {
    state,
    persistCmsUpdate,
    persistSiteSettings,
    setWebsiteSections,
    setFacilities,
    setFaqs,
    setLegalDocuments,
    updateSiteSettings,
  } = useAcademyState();

  const sections = state.websiteSections;
  const [selectedId, setSelectedId] = useState(sections[0]?.id ?? 'hero');
  const [selectedHeroPageKey, setSelectedHeroPageKey] = useState('admissions');
  const [previewModalOpen, setPreviewModalOpen] = useState(false);
  const [valuesDraft, setValuesDraft] = useState(state.siteSettings.aboutValues.join(', '));
  const [editingFacilityId, setEditingFacilityId] = useState<string | null>(null);
  const [editingFaqId, setEditingFaqId] = useState<string | null>(null);
  const [editingPolicySlug, setEditingPolicySlug] = useState<LegalDocumentSlug | null>(null);
  const [sectionError, setSectionError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    setValuesDraft(state.siteSettings.aboutValues.join(', '));
  }, [state.siteSettings.aboutValues]);

  useScrollLock(previewModalOpen);

  useEffect(() => {
    if (!previewModalOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setPreviewModalOpen(false);
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [previewModalOpen]);

  const activeSection = sections.find((s) => s.id === selectedId) ?? sections[0];
  const activeIndex = sections.findIndex((s) => s.id === activeSection?.id);

  function updateField<K extends keyof AdminWebsiteContentSection>(
    field: K,
    value: AdminWebsiteContentSection[K],
  ) {
    if (!activeSection) return;
    setWebsiteSections((prev) =>
      prev.map((sec) => (sec.id === activeSection.id ? { ...sec, [field]: value } : sec)),
    );
  }

  async function moveSection(index: number, direction: -1 | 1) {
    const targetIndex = index + direction;
    if (targetIndex < 0 || targetIndex >= sections.length) return;
    const res = await persistCmsUpdate((prev) => {
      const next = [...prev.websiteSections];
      const [moved] = next.splice(index, 1);
      if (!moved) return prev;
      next.splice(targetIndex, 0, moved);
      return { ...prev, websiteSections: next };
    });
    if (!res.ok) {
      showToast('Reorder Failed', res.error ?? 'Could not save section order.', 'warning');
      return;
    }
    showToast(
      'Section Order Saved',
      res.localOnly
        ? 'Section order updated locally (Local Preview Mode).'
        : 'Section order saved to Supabase.',
      'info',
    );
  }

  async function toggleSectionVisibility() {
    if (!activeSection) return;
    const nextVisible = !(activeSection.visible !== false);
    const res = await persistCmsUpdate((prev) => ({
      ...prev,
      websiteSections: prev.websiteSections.map((sec) =>
        sec.id === activeSection.id ? { ...sec, visible: nextVisible } : sec,
      ),
    }));
    if (!res.ok) {
      showToast('Update Failed', res.error ?? 'Could not update section visibility.', 'warning');
      return;
    }
    showToast(
      nextVisible ? 'Section Visible' : 'Section Hidden',
      res.localOnly
        ? `${activeSection.label} visibility updated locally (Local Preview Mode).`
        : `${activeSection.label} visibility saved to Supabase.`,
      'info',
    );
  }

  async function addFacilityItem() {
    const newId = `fac-${Date.now()}`;
    const newItem: AdminFacilityItem = {
      id: newId,
      title: 'New Facility Item',
      category: 'Ground & Nets',
      description: '',
      published: false,
    };
    const res = await persistCmsUpdate((prev) => ({
      ...prev,
      facilities: [...prev.facilities, newItem],
    }));
    if (!res.ok) {
      showToast('Add Failed', res.error ?? 'Could not add facility item.', 'warning');
      return;
    }
    setEditingFacilityId(newId);
    showToast(
      'Facility Added',
      res.localOnly
        ? 'Facility item added locally (Local Preview Mode). Enter confirmed details and save.'
        : 'Facility item saved to Supabase. Enter confirmed details and publish when ready.',
    );
  }

  function updateFacilityItem(id: string, patch: Partial<AdminFacilityItem>) {
    setFacilities((prev) =>
      prev.map((item) => (item.id === id ? { ...item, ...patch } : item)),
    );
  }

  async function toggleFacilityPublish(facility: AdminFacilityItem, nextPublished: boolean) {
    const res = await persistCmsUpdate((prev) => ({
      ...prev,
      facilities: prev.facilities.map((item) =>
        item.id === facility.id ? { ...item, published: nextPublished } : item,
      ),
    }));
    if (!res.ok) {
      showToast('Update Failed', res.error ?? 'Could not update facility visibility.', 'warning');
      return;
    }
    showToast(
      nextPublished ? 'Facility Published' : 'Facility Hidden',
      res.localOnly
        ? `${facility.title} updated locally (Local Preview Mode).`
        : `${facility.title} visibility saved to Supabase.`,
      'info',
    );
  }

  async function deleteFacilityItem(id: string) {
    const res = await persistCmsUpdate((prev) => ({
      ...prev,
      facilities: prev.facilities.filter((item) => item.id !== id),
    }));
    if (!res.ok) {
      showToast('Delete Failed', res.error ?? 'Could not delete facility item.', 'warning');
      return;
    }
    if (editingFacilityId === id) {
      setEditingFacilityId(null);
    }
    showToast(
      'Facility Removed',
      res.localOnly
        ? 'Facility item removed locally (Local Preview Mode).'
        : 'Facility item deleted from Supabase.',
      'warning',
    );
  }

  async function addFaqItem() {
    const newId = `faq-${Date.now()}`;
    const newItem: AdminFaqItem = {
      id: newId,
      category: 'Admissions',
      question: 'New Academy Question',
      answer: 'To be confirmed',
      published: true,
    };
    const res = await persistCmsUpdate((prev) => ({
      ...prev,
      faqs: [...prev.faqs, newItem],
    }));
    if (!res.ok) {
      showToast('Add Failed', res.error ?? 'Could not add FAQ item.', 'warning');
      return;
    }
    setEditingFaqId(newId);
    showToast(
      'FAQ Added',
      res.localOnly
        ? 'FAQ added locally (Local Preview Mode). Update text and click Save Changes.'
        : 'FAQ saved to Supabase. Update question and answer then Save Changes.',
    );
  }

  function updateFaqItem(id: string, patch: Partial<AdminFaqItem>) {
    setFaqs((prev) => prev.map((item) => (item.id === id ? { ...item, ...patch } : item)));
  }

  async function toggleFaqPublish(faq: AdminFaqItem) {
    const nextPublished = !faq.published;
    const res = await persistCmsUpdate((prev) => ({
      ...prev,
      faqs: prev.faqs.map((item) =>
        item.id === faq.id ? { ...item, published: nextPublished } : item,
      ),
    }));
    if (!res.ok) {
      showToast('Update Failed', res.error ?? 'Could not update FAQ visibility.', 'warning');
      return;
    }
    showToast(
      nextPublished ? 'FAQ Published' : 'FAQ Hidden',
      res.localOnly
        ? 'FAQ visibility updated locally (Local Preview Mode).'
        : 'FAQ visibility saved to Supabase.',
      'info',
    );
  }

  async function deleteFaqItem(id: string) {
    const res = await persistCmsUpdate((prev) => ({
      ...prev,
      faqs: prev.faqs.filter((item) => item.id !== id),
    }));
    if (!res.ok) {
      showToast('Delete Failed', res.error ?? 'Could not remove FAQ item.', 'warning');
      return;
    }
    if (editingFaqId === id) {
      setEditingFaqId(null);
    }
    showToast(
      'FAQ Removed',
      res.localOnly
        ? 'Question removed locally (Local Preview Mode).'
        : 'Question removed from Supabase.',
      'warning',
    );
  }

  function updateLegalDocument(slug: LegalDocumentSlug, patch: Partial<AdminLegalDocument>) {
    setLegalDocuments((prev) =>
      prev.map((doc) => (doc.slug === slug ? { ...doc, ...patch } : doc)),
    );
  }

  async function toggleLegalPublish(doc: AdminLegalDocument, nextPublished: boolean) {
    const res = await persistCmsUpdate((prev) => ({
      ...prev,
      legalDocuments: prev.legalDocuments.map((item) =>
        item.slug === doc.slug ? { ...item, published: nextPublished } : item,
      ),
    }));
    if (!res.ok) {
      showToast('Update Failed', res.error ?? 'Could not update policy visibility.', 'warning');
      return;
    }
    showToast(
      nextPublished ? 'Policy Published' : 'Policy Hidden',
      res.localOnly
        ? `/${doc.slug} visibility updated locally (Local Preview Mode).`
        : `/${doc.slug} visibility saved to Supabase.`,
      'info',
    );
  }

  async function saveCurrentSection(publish = false) {
    if (!activeSection) return;
    setSectionError(null);

    const fieldsToCheck = [
      activeSection.headline,
      activeSection.subheadline,
      activeSection.ctaLabel,
      activeSection.bodyNotes,
    ];
    if (activeSection.id === 'about') {
      fieldsToCheck.push(
        state.siteSettings.founderName,
        state.siteSettings.founderRole,
        state.siteSettings.aboutStory,
        state.siteSettings.aboutMission,
        state.siteSettings.aboutVision,
        valuesDraft,
      );
    }
    if (activeSection.id === 'programs') {
      fieldsToCheck.push(...Object.values(state.siteSettings.programsDetails));
    }
    if (activeSection.id === 'admissions') {
      fieldsToCheck.push(...Object.values(state.siteSettings.admissionsDetails));
    }
    if (activeSection.id === 'schedule') {
      fieldsToCheck.push(...Object.values(state.siteSettings.scheduleDetails));
    }
    if (activeSection.id === 'achievements') {
      fieldsToCheck.push(...Object.values(state.siteSettings.achievementsDetails));
    }
    if (activeSection.id === 'facilities') {
      fieldsToCheck.push(state.siteSettings.facilitiesDetails.availabilityStatus);
      for (const item of state.facilities) {
        fieldsToCheck.push(item.title, item.description);
      }
    }
    if (activeSection.id === 'fees') {
      fieldsToCheck.push(...Object.values(state.siteSettings.feesDetails));
    }
    if (activeSection.id === 'faqs') {
      for (const faq of state.faqs) {
        fieldsToCheck.push(faq.category, faq.question, faq.answer);
      }
    }
    if (activeSection.id === 'footer') {
      for (const doc of state.legalDocuments) {
        fieldsToCheck.push(doc.title, doc.summary, doc.content);
      }
    }

    if (containsUnsafeHtml(fieldsToCheck)) {
      const msg = 'HTML tags (< or >) are not permitted in website text.';
      setSectionError(msg);
      showToast('Blocked Unsafe Input', msg, 'warning');
      return;
    }

    const parsedValues =
      activeSection.id === 'about'
        ? valuesDraft
            .split(/[,\n]+/)
            .map((v) => v.trim())
            .filter(Boolean)
        : null;

    setIsSaving(true);
    try {
      const res = await persistCmsUpdate((prev) => ({
        ...prev,
        siteSettings:
          parsedValues !== null
            ? {
                ...prev.siteSettings,
                aboutValues: parsedValues,
              }
            : prev.siteSettings,
        websiteSections: prev.websiteSections.map((sec) =>
          sec.id === activeSection.id
            ? {
                ...sec,
                published: publish ? true : (sec.published ?? true),
                lastUpdatedLabel: publish ? 'Published' : 'Saved',
              }
            : sec,
        ),
      }));

      if (!res.ok) {
        const msg = res.error ?? 'Failed to save section content to Supabase.';
        setSectionError(msg);
        showToast('Save Failed', msg, 'warning');
        return;
      }

      showToast(
        publish ? 'Section Published' : 'Changes Saved',
        res.localOnly
          ? `"${activeSection.label}" updated locally (Local Preview Mode — not synced to Supabase).`
          : `"${activeSection.label}" ${publish ? 'published to Supabase' : 'saved to Supabase'}.`,
      );
    } finally {
      setIsSaving(false);
    }
  }

  function handleSaveSection(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void saveCurrentSection(false);
  }

  if (!activeSection) return null;
  const isVisible = activeSection.visible !== false;
  const activePageHeroKey = SECTION_TO_PAGE_KEY[activeSection.id];
  const activePageHeroDef = PUBLIC_PAGE_HERO_DEFINITIONS.find((p) => p.key === activePageHeroKey);

  const heroPresetAssets = [
    { label: 'Floodlit Cricket Ground & Practice Nets', src: ABOUT_HERO_GROUND_VISUAL },
    { label: 'Stadium Tape Ball Action Hero', src: HERO_STADIUM_VISUAL },
    { label: 'Floodlit Pitch Backdrop', src: heroImg },
    { label: 'Practice Lanes', src: lanesImg },
    { label: 'Power Batting Drill', src: battingImg },
    { label: 'Pace Bowling Drill', src: paceImg },
    { label: 'Fielding & Catching', src: fieldingImg },
  ];

  const selectedPageHeroDef =
    PUBLIC_PAGE_HERO_DEFINITIONS.find((p) => p.key === selectedHeroPageKey) ??
    PUBLIC_PAGE_HERO_DEFINITIONS[0];

  const selectedPageHeroValue =
    selectedPageHeroDef.key === 'home'
      ? state.siteSettings.heroMedia
      : (state.siteSettings.pageHeroBackgrounds?.[selectedPageHeroDef.key] ??
          createManagedMedia(null));

  async function handleSelectedPageHeroChange(next: typeof selectedPageHeroValue) {
    const res =
      selectedPageHeroDef.key === 'home'
        ? await persistSiteSettings((prev) => ({ ...prev, heroMedia: next }))
        : await persistSiteSettings((prev) => ({
            ...prev,
            pageHeroBackgrounds: {
              ...(prev.pageHeroBackgrounds ?? {}),
              [selectedPageHeroDef.key]: next,
            },
          }));

    if (!res.ok) {
      showToast('Save Failed', res.error ?? 'Could not save hero background.', 'warning');
      return;
    }
    showToast(
      'Hero Background Updated',
      res.localOnly
        ? `${selectedPageHeroDef.label} background saved locally (Local Preview Mode).`
        : `${selectedPageHeroDef.label} background saved to Supabase.`,
    );
  }

  return (
    <div className="space-y-5">
      <AdminPageHeader
        title="Website Content Management (CMS)"
        description="Manage website section headlines, copy, visibility, order, and hero/about visuals with live preview."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button type="button" variant="outline" size="sm" onClick={() => setPreviewModalOpen(true)}>
              <Eye className="h-4 w-4" aria-hidden="true" />
              <span>Preview</span>
            </Button>
            <Button to="/" variant="secondary" size="sm">
              <Globe className="h-4 w-4 text-[#D5A52B]" aria-hidden="true" />
              <span>View Public Site</span>
            </Button>
          </div>
        }
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
        {/* Compact Sticky Left Sidebar: Section Selector + Live Preview Card */}
        <div className="lg:col-span-5 lg:sticky lg:top-[84px] space-y-5">
          <Card padding="sm" className="space-y-1.5">
            <div className="flex items-center justify-between px-3 py-1.5">
              <p className="text-xs font-bold uppercase tracking-wider text-[#64748B] dark:text-[#A3B4CC]">
                Website Sections ({sections.length})
              </p>
              <span className="text-[11px] font-medium text-[#64748B] dark:text-[#7F95B8]">
                {sections.filter((s) => s.visible !== false).length} visible
              </span>
            </div>
            <div className="space-y-1 max-h-[340px] overflow-y-auto pr-0.5">
              {sections.map((sec, idx) => {
                const active = sec.id === activeSection.id;
                const secVisible = sec.visible !== false;
                return (
                  <div
                    key={sec.id}
                    className={`flex items-center gap-1 rounded-[10px] px-2 py-1.5 transition-colors ${
                      active
                        ? 'bg-[#D5A52B] text-[#050D1B]'
                        : 'text-[#07152C] hover:bg-[#F5F7FA] dark:text-[#E2E8F0] dark:hover:bg-[#162B4D]'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => setSelectedId(sec.id)}
                      className="flex min-w-0 flex-1 items-center justify-between gap-2 px-1.5 py-1 text-left text-xs font-semibold cursor-pointer"
                    >
                      <span className="truncate">{sec.label}</span>
                      <span
                        className={`text-[10px] font-semibold shrink-0 ${
                          active ? 'text-[#050D1B]/80' : 'text-[#64748B] dark:text-[#A3B4CC]'
                        }`}
                      >
                        {secVisible ? (sec.published === false ? 'Draft' : 'Live') : 'Hidden'}
                      </span>
                    </button>

                    <div className="flex items-center gap-0.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => void moveSection(idx, -1)}
                        disabled={idx === 0}
                        aria-label={`Move ${sec.label} up`}
                        className={`inline-flex h-6 w-6 items-center justify-center rounded-[6px] disabled:opacity-30 cursor-pointer ${
                          active ? 'hover:bg-[#050D1B]/10' : 'hover:bg-[#E2E8F0] dark:hover:bg-white/10'
                        }`}
                      >
                        <ArrowUp className="h-3 w-3" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => void moveSection(idx, 1)}
                        disabled={idx === sections.length - 1}
                        aria-label={`Move ${sec.label} down`}
                        className={`inline-flex h-6 w-6 items-center justify-center rounded-[6px] disabled:opacity-30 cursor-pointer ${
                          active ? 'hover:bg-[#050D1B]/10' : 'hover:bg-[#E2E8F0] dark:hover:bg-white/10'
                        }`}
                      >
                        <ArrowDown className="h-3 w-3" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </Card>

          <Card tone="navy" padding="md" className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#D5A52B]">
                Live Section Preview
              </p>
              <AdminStatusBadge
                label={isVisible ? 'Visible' : 'Hidden'}
                variant={isVisible ? 'success' : 'neutral'}
              />
            </div>
            <h3 className="font-display text-xl font-bold text-white leading-tight">
              {activeSection.headline}
            </h3>
            <p className="text-sm text-white/80">{activeSection.subheadline}</p>
            {activeSection.bodyNotes && (
              <p className="text-xs leading-relaxed text-white/65 line-clamp-3">
                {activeSection.bodyNotes}
              </p>
            )}
            <div className="pt-1">
              <span className="inline-flex h-9 items-center rounded-[10px] bg-[#D5A52B] px-4 text-xs font-bold text-[#050D1B]">
                {activeSection.ctaLabel || 'Action Button'}
              </span>
            </div>
          </Card>
        </div>

        {/* Right Column: Compact Structured Section Editor */}
        <div className="lg:col-span-7">
          <Card padding="lg" className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E2E8F0] pb-4 dark:border-white/10">
              <div>
                <h2 className="text-lg font-bold text-[#07152C] dark:text-white">
                  {activeSection.label}
                </h2>
                <p className="text-xs text-[#64748B] dark:text-[#A3B4CC]">
                  Section #{activeIndex + 1} · Status: {activeSection.lastUpdatedLabel}
                </p>
              </div>

              <button
                type="button"
                onClick={() => void toggleSectionVisibility()}
                className={`inline-flex h-9 items-center gap-2 rounded-[10px] border px-3 text-xs font-semibold transition-colors cursor-pointer ${
                  isVisible
                    ? 'border-[#D5A52B]/50 bg-[#D5A52B]/15 text-[#9A6F0A] dark:text-[#D5A52B]'
                    : 'border-[#E2E8F0] bg-[#F5F7FA] text-[#64748B] dark:border-white/15 dark:bg-[#07152C] dark:text-[#A3B4CC]'
                }`}
              >
                {isVisible ? (
                  <>
                    <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Visible on Homepage</span>
                  </>
                ) : (
                  <>
                    <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Hidden on Homepage</span>
                  </>
                )}
              </button>
            </div>

            <form onSubmit={handleSaveSection} className="space-y-4">
              <div className="space-y-4">
                <Input
                  label="Section Heading"
                  value={activeSection.headline}
                  onChange={(e) => updateField('headline', e.target.value)}
                  required
                />
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <Input
                    label="Supporting Subheading"
                    value={activeSection.subheadline}
                    onChange={(e) => updateField('subheadline', e.target.value)}
                    required
                  />
                  <Input
                    label="Primary Button Label"
                    value={activeSection.ctaLabel}
                    onChange={(e) => updateField('ctaLabel', e.target.value)}
                  />
                </div>
                <Textarea
                  label="Section Description / Summary"
                  value={activeSection.bodyNotes}
                  onChange={(e) => updateField('bodyNotes', e.target.value)}
                />
              </div>

              {activeSection.id === 'hero' && (
                <div className="border-t border-[#E2E8F0] pt-4 dark:border-white/10">
                  <ImageManager
                    label="Home Hero Backdrop Image"
                    emptyPlaceholderLabel="Using Navy/Gold Theme (No Photo)"
                    value={state.siteSettings.heroMedia}
                    onChange={(heroMedia) =>
                      updateSiteSettings((prev) => ({ ...prev, heroMedia }))
                    }
                    aspectRatio="16/9"
                    presetAssets={heroPresetAssets}
                    storageFolder="hero"
                  />
                </div>
              )}

              {activePageHeroKey && activePageHeroDef && (
                <div className="border-t border-[#E2E8F0] pt-4 dark:border-white/10">
                  <ImageManager
                    label={`${activePageHeroDef.label} Page Hero Background`}
                    emptyPlaceholderLabel="Using Navy/Gold Theme (No Photo)"
                    helperText={`Optional custom hero background for ${activePageHeroDef.path}. Leave empty to use the academy navy and gold theme background.`}
                    value={
                      state.siteSettings.pageHeroBackgrounds?.[activePageHeroKey] ??
                      createManagedMedia(null)
                    }
                    onChange={(nextBg) =>
                      updateSiteSettings((prev) => ({
                        ...prev,
                        pageHeroBackgrounds: {
                          ...(prev.pageHeroBackgrounds ?? {}),
                          [activePageHeroKey]: nextBg,
                        },
                      }))
                    }
                    aspectRatio="16/9"
                    presetAssets={heroPresetAssets}
                    storageFolder={`page-heroes/${activePageHeroKey}`}
                  />
                </div>
              )}

              {activeSection.id === 'about' && (
                <div className="space-y-5 border-t border-[#E2E8F0] pt-4 dark:border-white/10">
                  <ImageManager
                    label="Owner Photo"
                    emptyPlaceholderLabel="Add Owner Photo"
                    helperText="Upload an actual portrait of Founder / Owner Sami Khan for the Founder Story section on the About page. Adjust crop, zoom, fit, and focal position to keep the subject visible on desktop and mobile; leave empty to display a neutral silhouette placeholder."
                    value={state.siteSettings.ownerMedia}
                    onChange={(ownerMedia) =>
                      updateSiteSettings((prev) => ({ ...prev, ownerMedia }))
                    }
                    aspectRatio="4/3"
                    defaultTransform={{ fit: 'cover', posX: 50, posY: 25, scale: 1 }}
                    storageFolder="owner"
                  />

                  <div className="space-y-4 rounded-[14px] border border-[#E2E8F0] bg-[#F5F7FA]/60 p-4 dark:border-white/10 dark:bg-[#07152C]/60">
                    <div>
                      <h3 className="text-sm font-bold text-[#07152C] dark:text-white">
                        About Page — Founder Profile, Story, Mission &amp; Vision
                      </h3>
                      <p className="text-xs text-[#64748B] dark:text-[#A3B4CC]">
                        Leave any unconfirmed field empty to hide it cleanly on the public About page.
                      </p>
                    </div>

                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <Input
                        label="Founder / Owner Name"
                        value={state.siteSettings.founderName}
                        onChange={(e) =>
                          updateSiteSettings((prev) => ({
                            ...prev,
                            founderName: e.target.value,
                          }))
                        }
                      />
                      <Input
                        label="Owner Role Title"
                        value={state.siteSettings.founderRole}
                        onChange={(e) =>
                          updateSiteSettings((prev) => ({
                            ...prev,
                            founderRole: e.target.value,
                          }))
                        }
                        placeholder="Founder / Owner"
                      />
                    </div>

                    <Textarea
                      label="Founder Story (Separate paragraphs with a blank line)"
                      value={state.siteSettings.aboutStory}
                      onChange={(e) =>
                        updateSiteSettings((prev) => ({
                          ...prev,
                          aboutStory: e.target.value,
                        }))
                      }
                      rows={4}
                    />

                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <Textarea
                        label="Academy Mission"
                        value={state.siteSettings.aboutMission}
                        onChange={(e) =>
                          updateSiteSettings((prev) => ({
                            ...prev,
                            aboutMission: e.target.value,
                          }))
                        }
                        rows={4}
                      />
                      <Textarea
                        label="Academy Vision"
                        value={state.siteSettings.aboutVision}
                        onChange={(e) =>
                          updateSiteSettings((prev) => ({
                            ...prev,
                            aboutVision: e.target.value,
                          }))
                        }
                        rows={4}
                      />
                    </div>

                    <Input
                      label="Core Academy Values (Comma-separated)"
                      value={valuesDraft}
                      onChange={(e) => setValuesDraft(e.target.value)}
                      placeholder="Discipline, Hard Work, Consistency, Fitness..."
                    />
                  </div>

                  <ImageManager
                    label="Homepage Academy Ground Visual"
                    helperText="General academy training ground image shown on the Homepage introduction section."
                    value={state.siteSettings.aboutMedia}
                    onChange={(aboutMedia) =>
                      updateSiteSettings((prev) => ({ ...prev, aboutMedia }))
                    }
                    aspectRatio="4/3"
                    presetAssets={[
                      { label: 'Practice Lanes', src: lanesImg },
                      { label: 'Stadium Tape Ball Action Hero', src: HERO_STADIUM_VISUAL },
                      { label: 'Floodlit Pitch Backdrop', src: heroImg },
                    ]}
                    storageFolder="about"
                  />
                </div>
              )}

              {activeSection.id === 'programs' && (
                <div className="space-y-4 border-t border-[#E2E8F0] pt-4 dark:border-white/10">
                  <div>
                    <h3 className="text-sm font-bold text-[#07152C] dark:text-white">
                      Programs Page — Training Approach &amp; Unconfirmed Details
                    </h3>
                    <p className="text-xs text-[#64748B] dark:text-[#A3B4CC]">
                      Defaults unconfirmed offerings to &ldquo;To be confirmed&rdquo; until confirmed by academy administration.
                    </p>
                  </div>
                  <Textarea
                    label="Coaching Approach Summary"
                    value={state.siteSettings.programsDetails.approachSummary}
                    onChange={(e) =>
                      updateSiteSettings((prev) => ({
                        ...prev,
                        programsDetails: {
                          ...prev.programsDetails,
                          approachSummary: e.target.value,
                        },
                      }))
                    }
                    rows={3}
                  />
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-3 sm:items-end">
                    <Input
                      label="Individual Progression Plans"
                      value={state.siteSettings.programsDetails.progressionPlans}
                      onChange={(e) =>
                        updateSiteSettings((prev) => ({
                          ...prev,
                          programsDetails: {
                            ...prev.programsDetails,
                            progressionPlans: e.target.value,
                          },
                        }))
                      }
                    />
                    <Input
                      label="Additional Programs & Formats"
                      value={state.siteSettings.programsDetails.additionalFormats}
                      onChange={(e) =>
                        updateSiteSettings((prev) => ({
                          ...prev,
                          programsDetails: {
                            ...prev.programsDetails,
                            additionalFormats: e.target.value,
                          },
                        }))
                      }
                    />
                    <Input
                      label="Hard-Ball Cricket Training"
                      value={state.siteSettings.programsDetails.hardBallTraining}
                      onChange={(e) =>
                        updateSiteSettings((prev) => ({
                          ...prev,
                          programsDetails: {
                            ...prev.programsDetails,
                            hardBallTraining: e.target.value,
                          },
                        }))
                      }
                    />
                  </div>
                </div>
              )}

              {activeSection.id === 'admissions' && (
                <div className="space-y-4 border-t border-[#E2E8F0] pt-4 dark:border-white/10">
                  <div>
                    <h3 className="text-sm font-bold text-[#07152C] dark:text-white">
                      Admissions Page Details (Editable Fields)
                    </h3>
                    <p className="text-xs text-[#64748B] dark:text-[#A3B4CC]">
                      Defaults to &ldquo;To be confirmed&rdquo; until confirmed by academy administration.
                    </p>
                  </div>
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <Input
                      label="Who Can Join"
                      value={state.siteSettings.admissionsDetails.whoCanJoin}
                      onChange={(e) =>
                        updateSiteSettings((prev) => ({
                          ...prev,
                          admissionsDetails: {
                            ...prev.admissionsDetails,
                            whoCanJoin: e.target.value,
                          },
                        }))
                      }
                    />
                    <Input
                      label="Minimum & Maximum Age"
                      value={state.siteSettings.admissionsDetails.ageRange}
                      onChange={(e) =>
                        updateSiteSettings((prev) => ({
                          ...prev,
                          admissionsDetails: {
                            ...prev.admissionsDetails,
                            ageRange: e.target.value,
                          },
                        }))
                      }
                    />
                    <Input
                      label="Age Groups / Categories"
                      value={state.siteSettings.admissionsDetails.ageGroups}
                      onChange={(e) =>
                        updateSiteSettings((prev) => ({
                          ...prev,
                          admissionsDetails: {
                            ...prev.admissionsDetails,
                            ageGroups: e.target.value,
                          },
                        }))
                      }
                    />
                    <Input
                      label="Previous Experience Policy"
                      value={state.siteSettings.admissionsDetails.previousExperience}
                      onChange={(e) =>
                        updateSiteSettings((prev) => ({
                          ...prev,
                          admissionsDetails: {
                            ...prev.admissionsDetails,
                            previousExperience: e.target.value,
                          },
                        }))
                      }
                    />
                    <Input
                      label="Trial Session Availability"
                      value={state.siteSettings.admissionsDetails.trialSessions}
                      onChange={(e) =>
                        updateSiteSettings((prev) => ({
                          ...prev,
                          admissionsDetails: {
                            ...prev.admissionsDetails,
                            trialSessions: e.target.value,
                          },
                        }))
                      }
                    />
                    <Input
                      label="Required Documents"
                      value={state.siteSettings.admissionsDetails.requiredDocuments}
                      onChange={(e) =>
                        updateSiteSettings((prev) => ({
                          ...prev,
                          admissionsDetails: {
                            ...prev.admissionsDetails,
                            requiredDocuments: e.target.value,
                          },
                        }))
                      }
                    />
                    <Input
                      label="Who Receives Applications"
                      value={state.siteSettings.admissionsDetails.whoReceivesApplications}
                      onChange={(e) =>
                        updateSiteSettings((prev) => ({
                          ...prev,
                          admissionsDetails: {
                            ...prev.admissionsDetails,
                            whoReceivesApplications: e.target.value,
                          },
                        }))
                      }
                    />
                    <Input
                      label="Who Confirms Admission"
                      value={state.siteSettings.admissionsDetails.whoConfirmsAdmission}
                      onChange={(e) =>
                        updateSiteSettings((prev) => ({
                          ...prev,
                          admissionsDetails: {
                            ...prev.admissionsDetails,
                            whoConfirmsAdmission: e.target.value,
                          },
                        }))
                      }
                    />
                  </div>
                  <Textarea
                    label="Eligibility & Safety Requirements"
                    value={state.siteSettings.admissionsDetails.eligibilitySafety}
                    onChange={(e) =>
                      updateSiteSettings((prev) => ({
                        ...prev,
                        admissionsDetails: {
                          ...prev.admissionsDetails,
                          eligibilitySafety: e.target.value,
                        },
                      }))
                    }
                    rows={2}
                  />
                  <Textarea
                    label="Admission Process"
                    value={state.siteSettings.admissionsDetails.admissionProcess}
                    onChange={(e) =>
                      updateSiteSettings((prev) => ({
                        ...prev,
                        admissionsDetails: {
                          ...prev.admissionsDetails,
                          admissionProcess: e.target.value,
                        },
                      }))
                    }
                    rows={2}
                  />
                </div>
              )}

              {activeSection.id === 'schedule' && (
                <div className="space-y-4 border-t border-[#E2E8F0] pt-4 dark:border-white/10">
                  <div>
                    <h3 className="text-sm font-bold text-[#07152C] dark:text-white">
                      Schedule &amp; Ground Details (Editable Fields)
                    </h3>
                    <p className="text-xs text-[#64748B] dark:text-[#A3B4CC]">
                      Leave as &ldquo;To be confirmed&rdquo; until official batch timings and ground details are finalized.
                    </p>
                  </div>
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <Input
                      label="Training Days"
                      value={state.siteSettings.scheduleDetails.trainingDays}
                      onChange={(e) =>
                        updateSiteSettings((prev) => ({
                          ...prev,
                          scheduleDetails: {
                            ...prev.scheduleDetails,
                            trainingDays: e.target.value,
                          },
                        }))
                      }
                    />
                    <Input
                      label="Morning & Evening Timings"
                      value={state.siteSettings.scheduleDetails.morningEveningTimings}
                      onChange={(e) =>
                        updateSiteSettings((prev) => ({
                          ...prev,
                          scheduleDetails: {
                            ...prev.scheduleDetails,
                            morningEveningTimings: e.target.value,
                          },
                        }))
                      }
                    />
                    <Input
                      label="Other Batch Timings"
                      value={state.siteSettings.scheduleDetails.otherBatchTimings}
                      onChange={(e) =>
                        updateSiteSettings((prev) => ({
                          ...prev,
                          scheduleDetails: {
                            ...prev.scheduleDetails,
                            otherBatchTimings: e.target.value,
                          },
                        }))
                      }
                    />
                    <Input
                      label="Max Students per Batch"
                      value={state.siteSettings.scheduleDetails.maxStudentsPerBatch}
                      onChange={(e) =>
                        updateSiteSettings((prev) => ({
                          ...prev,
                          scheduleDetails: {
                            ...prev.scheduleDetails,
                            maxStudentsPerBatch: e.target.value,
                          },
                        }))
                      }
                    />
                    <Input
                      label="Session Duration"
                      value={state.siteSettings.scheduleDetails.sessionDuration}
                      onChange={(e) =>
                        updateSiteSettings((prev) => ({
                          ...prev,
                          scheduleDetails: {
                            ...prev.scheduleDetails,
                            sessionDuration: e.target.value,
                          },
                        }))
                      }
                    />
                    <Input
                      label="Exact Venue / Ground Address"
                      value={state.siteSettings.scheduleDetails.exactVenueAddress}
                      onChange={(e) =>
                        updateSiteSettings((prev) => ({
                          ...prev,
                          scheduleDetails: {
                            ...prev.scheduleDetails,
                            exactVenueAddress: e.target.value,
                          },
                        }))
                      }
                    />
                    <Input
                      label="Ground Ownership"
                      value={state.siteSettings.scheduleDetails.groundOwnership}
                      onChange={(e) =>
                        updateSiteSettings((prev) => ({
                          ...prev,
                          scheduleDetails: {
                            ...prev.scheduleDetails,
                            groundOwnership: e.target.value,
                          },
                        }))
                      }
                    />
                    <Input
                      label="Seasonal Schedule Changes"
                      value={state.siteSettings.scheduleDetails.seasonalChanges}
                      onChange={(e) =>
                        updateSiteSettings((prev) => ({
                          ...prev,
                          scheduleDetails: {
                            ...prev.scheduleDetails,
                            seasonalChanges: e.target.value,
                          },
                        }))
                      }
                    />
                  </div>
                </div>
              )}

              {activeSection.id === 'achievements' && (
                <div className="space-y-4 border-t border-[#E2E8F0] pt-4 dark:border-white/10">
                  <div>
                    <h3 className="text-sm font-bold text-[#07152C] dark:text-white">
                      Achievements &amp; Competitions Status
                    </h3>
                    <p className="text-xs text-[#64748B] dark:text-[#A3B4CC]">
                      Manage the verified summary and confirmation statuses shown on /achievements.
                    </p>
                  </div>
                  <Textarea
                    label="Leagues & Tournaments Overview"
                    value={state.siteSettings.achievementsDetails.leaguesOverview}
                    onChange={(e) =>
                      updateSiteSettings((prev) => ({
                        ...prev,
                        achievementsDetails: {
                          ...prev.achievementsDetails,
                          leaguesOverview: e.target.value,
                        },
                      }))
                    }
                    rows={3}
                  />
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                    <Input
                      label="Academy Records & Awards"
                      value={state.siteSettings.achievementsDetails.recordsStatus}
                      onChange={(e) =>
                        updateSiteSettings((prev) => ({
                          ...prev,
                          achievementsDetails: {
                            ...prev.achievementsDetails,
                            recordsStatus: e.target.value,
                          },
                        }))
                      }
                    />
                    <Input
                      label="Player Stories & Honours"
                      value={state.siteSettings.achievementsDetails.playerStoriesStatus}
                      onChange={(e) =>
                        updateSiteSettings((prev) => ({
                          ...prev,
                          achievementsDetails: {
                            ...prev.achievementsDetails,
                            playerStoriesStatus: e.target.value,
                          },
                        }))
                      }
                    />
                    <Input
                      label="Affiliations & Partnerships"
                      value={state.siteSettings.achievementsDetails.partnershipsStatus}
                      onChange={(e) =>
                        updateSiteSettings((prev) => ({
                          ...prev,
                          achievementsDetails: {
                            ...prev.achievementsDetails,
                            partnershipsStatus: e.target.value,
                          },
                        }))
                      }
                    />
                  </div>
                </div>
              )}

              {activeSection.id === 'fees' && (
                <div className="space-y-4 border-t border-[#E2E8F0] pt-4 dark:border-white/10">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h3 className="text-sm font-bold text-[#07152C] dark:text-white">
                        Fees &amp; Plans Configuration
                      </h3>
                      <p className="text-xs text-[#64748B] dark:text-[#A3B4CC]">
                        Unconfirmed fee details default to &ldquo;To be confirmed&rdquo; publicly on /fees.
                      </p>
                    </div>
                    <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#07152C] dark:text-[#E2E8F0] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={state.siteSettings.showPublicFees}
                        onChange={(e) =>
                          updateSiteSettings((prev) => ({
                            ...prev,
                            showPublicFees: e.target.checked,
                          }))
                        }
                        className="h-4 w-4 accent-[#D5A52B]"
                      />
                      <span>Display Active Fee Packages on /fees</span>
                    </label>
                  </div>

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <Input
                      label="Public Fee Display Policy"
                      value={state.siteSettings.feesDetails.publicFeeDisplayNote}
                      onChange={(e) =>
                        updateSiteSettings((prev) => ({
                          ...prev,
                          feesDetails: {
                            ...prev.feesDetails,
                            publicFeeDisplayNote: e.target.value,
                          },
                        }))
                      }
                    />
                    <Input
                      label="Admission Fee"
                      value={state.siteSettings.feesDetails.admissionFee}
                      onChange={(e) =>
                        updateSiteSettings((prev) => ({
                          ...prev,
                          feesDetails: {
                            ...prev.feesDetails,
                            admissionFee: e.target.value,
                          },
                        }))
                      }
                    />
                    <Input
                      label="Monthly Fees & Packages"
                      value={state.siteSettings.feesDetails.monthlyAndPackages}
                      onChange={(e) =>
                        updateSiteSettings((prev) => ({
                          ...prev,
                          feesDetails: {
                            ...prev.feesDetails,
                            monthlyAndPackages: e.target.value,
                          },
                        }))
                      }
                    />
                    <Input
                      label="Trial Class Fee"
                      value={state.siteSettings.feesDetails.trialClassFee}
                      onChange={(e) =>
                        updateSiteSettings((prev) => ({
                          ...prev,
                          feesDetails: {
                            ...prev.feesDetails,
                            trialClassFee: e.target.value,
                          },
                        }))
                      }
                    />
                    <Input
                      label="Accepted Payment Methods"
                      value={state.siteSettings.feesDetails.paymentMethods}
                      onChange={(e) =>
                        updateSiteSettings((prev) => ({
                          ...prev,
                          feesDetails: {
                            ...prev.feesDetails,
                            paymentMethods: e.target.value,
                          },
                        }))
                      }
                    />
                    <Input
                      label="Due Dates, Discounts & Refunds"
                      value={state.siteSettings.feesDetails.dueDatesDiscountsRefund}
                      onChange={(e) =>
                        updateSiteSettings((prev) => ({
                          ...prev,
                          feesDetails: {
                            ...prev.feesDetails,
                            dueDatesDiscountsRefund: e.target.value,
                          },
                        }))
                      }
                    />
                  </div>
                </div>
              )}

              {activeSection.id === 'faqs' && (
                <div className="space-y-4 border-t border-[#E2E8F0] pt-4 dark:border-white/10">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h3 className="text-sm font-bold text-[#07152C] dark:text-white">
                        Frequently Asked Questions ({state.faqs.length})
                      </h3>
                      <p className="text-xs text-[#64748B] dark:text-[#A3B4CC]">
                        Manage verified Q&amp;A entries displayed publicly on /faqs.
                      </p>
                    </div>
                    <Button type="button" variant="primary" size="sm" onClick={() => void addFaqItem()}>
                      <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Add FAQ</span>
                    </Button>
                  </div>

                  <div className="space-y-3">
                    {state.faqs.map((faq) => {
                      const isExpanded = editingFaqId === faq.id;
                      return (
                        <div
                          key={faq.id}
                          className="rounded-[14px] border border-[#E2E8F0] bg-[#F5F7FA]/60 p-4 space-y-3 dark:border-white/10 dark:bg-[#07152C]/60"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="min-w-0">
                              <p className="text-[11px] font-bold uppercase tracking-wider text-[#64748B] dark:text-[#9EB2CE]">
                                {faq.category}
                              </p>
                              <p className="text-sm font-bold text-[#07152C] dark:text-white truncate">
                                {faq.question}
                              </p>
                            </div>
                            <div className="flex flex-wrap items-center gap-1.5">
                              <AdminStatusBadge
                                label={faq.published ? 'Published' : 'Hidden'}
                                variant={faq.published ? 'success' : 'neutral'}
                              />
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={() => void toggleFaqPublish(faq)}
                              >
                                {faq.published ? (
                                  <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                                ) : (
                                  <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                                )}
                                <span>{faq.published ? 'Hide' : 'Publish'}</span>
                              </Button>
                              <Button
                                type="button"
                                variant="secondary"
                                size="sm"
                                onClick={() => setEditingFaqId(isExpanded ? null : faq.id)}
                              >
                                <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                                <span>{isExpanded ? 'Close' : 'Edit'}</span>
                              </Button>
                              <button
                                type="button"
                                onClick={() => void deleteFaqItem(faq.id)}
                                aria-label={`Delete FAQ ${faq.question}`}
                                className="inline-flex h-8 w-8 items-center justify-center rounded-[8px] border border-[#C8202B]/30 text-[#C8202B] hover:bg-[#C8202B]/10 dark:border-[#F87171]/35 dark:text-[#FCA5A5] cursor-pointer"
                              >
                                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                              </button>
                            </div>
                          </div>

                          {isExpanded && (
                            <div className="space-y-3 border-t border-[#E2E8F0] pt-3 dark:border-white/10">
                              <Input
                                label="Category"
                                value={faq.category}
                                onChange={(e) =>
                                  updateFaqItem(faq.id, { category: e.target.value })
                                }
                              />
                              <Input
                                label="Question"
                                value={faq.question}
                                onChange={(e) =>
                                  updateFaqItem(faq.id, { question: e.target.value })
                                }
                              />
                              <Textarea
                                label="Answer"
                                value={faq.answer}
                                onChange={(e) =>
                                  updateFaqItem(faq.id, { answer: e.target.value })
                                }
                                rows={3}
                              />
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {activeSection.id === 'facilities' && (
                <div className="space-y-4 border-t border-[#E2E8F0] pt-4 dark:border-white/10">
                  <Input
                    label="Facilities Availability Status (Shown when no facility item is published)"
                    value={state.siteSettings.facilitiesDetails.availabilityStatus}
                    onChange={(e) =>
                      updateSiteSettings((prev) => ({
                        ...prev,
                        facilitiesDetails: {
                          ...prev.facilitiesDetails,
                          availabilityStatus: e.target.value,
                        },
                      }))
                    }
                  />
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h3 className="text-sm font-bold text-[#07152C] dark:text-white">
                        Confirmed Academy Facilities ({state.facilities.length})
                      </h3>
                      <p className="text-xs text-[#64748B] dark:text-[#A3B4CC]">
                        Only items with a confirmed title, description, and Published enabled appear
                        publicly on /facilities.
                      </p>
                    </div>
                    <Button type="button" variant="primary" size="sm" onClick={() => void addFacilityItem()}>
                      <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Add Facility</span>
                    </Button>
                  </div>

                  <div className="space-y-3">
                    {state.facilities.map((facility) => {
                      const isExpanded = editingFacilityId === facility.id;
                      const isReadyToPublish = Boolean(
                        facility.title.trim() && facility.description.trim(),
                      );
                      return (
                        <div
                          key={facility.id}
                          className="rounded-[14px] border border-[#E2E8F0] bg-[#F5F7FA]/60 p-4 space-y-3 dark:border-white/10 dark:bg-[#07152C]/60"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="min-w-0">
                              <p className="text-[11px] font-bold uppercase tracking-wider text-[#64748B] dark:text-[#9EB2CE]">
                                {facility.category}
                              </p>
                              <p className="text-sm font-bold text-[#07152C] dark:text-white truncate">
                                {facility.title || 'Untitled Facility'}
                              </p>
                            </div>

                            <div className="flex flex-wrap items-center gap-1.5">
                              <AdminStatusBadge
                                label={
                                  facility.published && isReadyToPublish ? 'Published' : 'Hidden'
                                }
                                variant={
                                  facility.published && isReadyToPublish ? 'success' : 'neutral'
                                }
                              />
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={() => {
                                  if (!facility.published && !isReadyToPublish) {
                                    showToast(
                                      'Description Required',
                                      'Add a confirmed description before publishing this facility.',
                                      'warning',
                                    );
                                    setEditingFacilityId(facility.id);
                                    return;
                                  }
                                  void toggleFacilityPublish(facility, !facility.published);
                                }}
                              >
                                {facility.published && isReadyToPublish ? (
                                  <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                                ) : (
                                  <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                                )}
                                <span>
                                  {facility.published && isReadyToPublish ? 'Hide' : 'Publish'}
                                </span>
                              </Button>
                              <Button
                                type="button"
                                variant="secondary"
                                size="sm"
                                onClick={() =>
                                  setEditingFacilityId(isExpanded ? null : facility.id)
                                }
                              >
                                <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                                <span>{isExpanded ? 'Close' : 'Edit'}</span>
                              </Button>
                              <button
                                type="button"
                                onClick={() => void deleteFacilityItem(facility.id)}
                                aria-label={`Delete ${facility.title}`}
                                className="inline-flex h-8 w-8 items-center justify-center rounded-[8px] border border-[#C8202B]/30 text-[#C8202B] hover:bg-[#C8202B]/10 dark:border-[#F87171]/35 dark:text-[#FCA5A5] cursor-pointer"
                              >
                                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                              </button>
                            </div>
                          </div>

                          {isExpanded && (
                            <div className="space-y-4 border-t border-[#E2E8F0] pt-4 dark:border-white/10">
                              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                                <Input
                                  label="Facility Title"
                                  value={facility.title}
                                  onChange={(e) =>
                                    updateFacilityItem(facility.id, { title: e.target.value })
                                  }
                                  required
                                />
                                <Select
                                  label="Category"
                                  value={facility.category}
                                  onChange={(e) =>
                                    updateFacilityItem(facility.id, {
                                      category: e.target.value as AdminFacilityItem['category'],
                                    })
                                  }
                                  options={FACILITY_CATEGORY_OPTIONS}
                                />
                              </div>

                              <Textarea
                                label="Confirmed Description"
                                value={facility.description}
                                onChange={(e) =>
                                  updateFacilityItem(facility.id, { description: e.target.value })
                                }
                                placeholder="Enter confirmed details for this facility (required before publishing publicly)..."
                                rows={3}
                              />

                              <ImageManager
                                label="Facility Photo (Optional)"
                                emptyPlaceholderLabel="Upload Real Facility Photo (Optional)"
                                helperText="Upload an actual photo of this facility. Leave empty to display it cleanly in the specification grid."
                                value={createManagedMedia(
                                  facility.imagePath ?? null,
                                  facility.imageTransform,
                                )}
                                onChange={(media) =>
                                  updateFacilityItem(facility.id, {
                                    imagePath: media.src ?? undefined,
                                    imageTransform: media.transform,
                                  })
                                }
                                aspectRatio="16/9"
                                storageFolder={`facilities/${facility.id}`}
                              />

                              <label className="inline-flex items-center gap-2.5 text-xs font-semibold text-[#07152C] dark:text-[#E2E8F0] cursor-pointer">
                                <input
                                  type="checkbox"
                                  checked={facility.published}
                                  onChange={(e) => {
                                    if (e.target.checked && !isReadyToPublish) {
                                      showToast(
                                        'Description Required',
                                        'Enter a confirmed title and description before publishing.',
                                        'warning',
                                      );
                                      return;
                                    }
                                    updateFacilityItem(facility.id, {
                                      published: e.target.checked,
                                    });
                                  }}
                                  className="h-4 w-4 accent-[#D5A52B]"
                                />
                                <span>Publish on public /facilities page</span>
                              </label>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {activeSection.id === 'footer' && (
                <div className="space-y-4 border-t border-[#E2E8F0] pt-4 dark:border-white/10">
                  <div>
                    <h3 className="text-sm font-bold text-[#07152C] dark:text-white">
                      Policy Pages — Content &amp; Public Visibility ({state.legalDocuments.length})
                    </h3>
                    <p className="text-xs text-[#64748B] dark:text-[#A3B4CC]">
                      Unconfirmed policy pages default to &ldquo;To be confirmed&rdquo; and stay hidden from footer and public navigation links until published.
                    </p>
                  </div>

                  <div className="space-y-3">
                    {state.legalDocuments.map((doc) => {
                      const isExpanded = editingPolicySlug === doc.slug;
                      return (
                        <div
                          key={doc.slug}
                          className="rounded-[14px] border border-[#E2E8F0] bg-[#F5F7FA]/60 p-4 space-y-3 dark:border-white/10 dark:bg-[#07152C]/60"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="min-w-0">
                              <p className="text-[11px] font-bold uppercase tracking-wider text-[#64748B] dark:text-[#9EB2CE]">
                                /{doc.slug}
                              </p>
                              <p className="text-sm font-bold text-[#07152C] dark:text-white truncate">
                                {doc.title || doc.slug}
                              </p>
                            </div>

                            <div className="flex flex-wrap items-center gap-1.5">
                              <AdminStatusBadge
                                label={doc.published ? 'Published' : 'Hidden'}
                                variant={doc.published ? 'success' : 'neutral'}
                              />
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={() => void toggleLegalPublish(doc, !doc.published)}
                              >
                                {doc.published ? (
                                  <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                                ) : (
                                  <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                                )}
                                <span>{doc.published ? 'Hide' : 'Publish'}</span>
                              </Button>
                              <Button
                                type="button"
                                variant="secondary"
                                size="sm"
                                onClick={() =>
                                  setEditingPolicySlug(isExpanded ? null : doc.slug)
                                }
                              >
                                <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                                <span>{isExpanded ? 'Close' : 'Edit'}</span>
                              </Button>
                            </div>
                          </div>

                          {isExpanded && (
                            <div className="space-y-3 border-t border-[#E2E8F0] pt-3 dark:border-white/10">
                              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                                <Input
                                  label="Policy Title"
                                  value={doc.title}
                                  onChange={(e) =>
                                    updateLegalDocument(doc.slug, { title: e.target.value })
                                  }
                                />
                                <Input
                                  label="Short Summary"
                                  value={doc.summary}
                                  onChange={(e) =>
                                    updateLegalDocument(doc.slug, { summary: e.target.value })
                                  }
                                  placeholder="To be confirmed"
                                />
                              </div>

                              <Textarea
                                label="Policy Details (Separate paragraphs with a blank line)"
                                value={doc.content}
                                onChange={(e) =>
                                  updateLegalDocument(doc.slug, { content: e.target.value })
                                }
                                placeholder="To be confirmed"
                                rows={4}
                              />

                              <label className="inline-flex items-center gap-2.5 text-xs font-semibold text-[#07152C] dark:text-[#E2E8F0] cursor-pointer">
                                <input
                                  type="checkbox"
                                  checked={doc.published}
                                  onChange={(e) =>
                                    updateLegalDocument(doc.slug, { published: e.target.checked })
                                  }
                                  className="h-4 w-4 accent-[#D5A52B]"
                                />
                                <span>
                                  Publish /{doc.slug} publicly (shows policy links in footer &amp; site navigation)
                                </span>
                              </label>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {sectionError && (
                <p role="alert" className="text-xs font-semibold text-[#C8202B] dark:text-[#FCA5A5]">
                  {sectionError}
                </p>
              )}

              <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-[#E2E8F0] dark:border-white/10">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setPreviewModalOpen(true)}
                >
                  <Eye className="h-4 w-4" aria-hidden="true" />
                  <span>Preview</span>
                </Button>

                <div className="flex flex-wrap items-center gap-2.5">
                  <Button type="submit" variant="secondary" size="sm" disabled={isSaving}>
                    <Save className="h-4 w-4" aria-hidden="true" />
                    <span>{isSaving ? 'Saving...' : 'Save Changes'}</span>
                  </Button>
                  <Button
                    type="button"
                    variant="primary"
                    size="sm"
                    disabled={isSaving}
                    onClick={() => void saveCurrentSection(true)}
                  >
                    <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                    <span>{isSaving ? 'Publishing...' : 'Publish'}</span>
                  </Button>
                </div>
              </div>
            </form>
          </Card>

          <Card padding="lg" className="mt-6 space-y-4">
            <div className="border-b border-[#E2E8F0] pb-3 dark:border-white/10">
              <h2 className="text-base font-bold text-[#07152C] dark:text-white">
                Page-Specific Hero Backgrounds
              </h2>
              <p className="text-xs text-[#64748B] dark:text-[#A3B4CC]">
                Assign, preview, replace, adjust framing, or remove hero backgrounds per public page. Pages without an image use the navy and gold theme background.
              </p>
            </div>

            <Select
              label="Select Public Page"
              value={selectedHeroPageKey}
              onChange={(e) => setSelectedHeroPageKey(e.target.value)}
              options={PUBLIC_PAGE_HERO_DEFINITIONS.map((page) => {
                const hasCustom =
                  page.key === 'home'
                    ? Boolean(state.siteSettings.heroMedia?.src)
                    : Boolean(state.siteSettings.pageHeroBackgrounds?.[page.key]?.src);
                return {
                  value: page.key,
                  label: `${page.label} (${page.path}) — ${hasCustom ? 'Custom Image' : 'Navy/Gold Theme'}`,
                };
              })}
            />

            <ImageManager
              label={`${selectedPageHeroDef.label} Hero Background`}
              emptyPlaceholderLabel="Using Navy/Gold Theme (No Photo)"
              helperText={
                selectedPageHeroDef.key === 'home'
                  ? 'Controls the single Homepage Hero background (/) shared with Hero Section and System Settings -> Logo & Visuals. Changes save immediately with your focal position and zoom settings.'
                  : `Applies only to ${selectedPageHeroDef.path}. Changes save immediately with your focal position and zoom settings.`
              }
              value={selectedPageHeroValue}
              onChange={handleSelectedPageHeroChange}
              aspectRatio="16/9"
              presetAssets={heroPresetAssets}
              storageFolder={
                selectedPageHeroDef.key === 'home'
                  ? 'hero'
                  : `page-heroes/${selectedPageHeroDef.key}`
              }
            />
          </Card>
        </div>
      </div>

      {/* Live Preview Modal */}
      {previewModalOpen &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-[#050D1B]/80 p-3 sm:p-6 backdrop-blur-sm"
            role="dialog"
            aria-modal="true"
            aria-label="Website Section Live Preview"
            onClick={() => setPreviewModalOpen(false)}
          >
            <div
              onClick={(event) => event.stopPropagation()}
              className="max-h-[calc(100dvh-2rem)] w-full max-w-2xl overflow-y-auto rounded-[20px] border border-white/15 bg-[#07152C] p-5 sm:p-8 text-white shadow-2xl space-y-5"
            >
              <div className="flex items-center justify-between border-b border-white/10 pb-3">
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#D5A52B]">
                    Live Section Preview
                  </p>
                  <p className="text-sm font-bold text-white">{activeSection.label}</p>
                </div>
                <button
                  type="button"
                  onClick={() => setPreviewModalOpen(false)}
                  aria-label="Close preview"
                  className="inline-flex h-10 w-10 items-center justify-center rounded-[10px] border border-white/15 text-white hover:bg-white/10 cursor-pointer"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>

              <div className="rounded-[16px] border border-white/10 bg-[#0F213B] p-6 space-y-4">
                <p className="text-xs font-bold uppercase tracking-wider text-[#D5A52B]">
                  {activeSection.subheadline}
                </p>
                <h3 className="font-display text-3xl font-extrabold uppercase tracking-tight text-white">
                  {activeSection.headline}
                </h3>
                {activeSection.bodyNotes && (
                  <p className="text-sm leading-relaxed text-[#C2D0E3]">
                    {activeSection.bodyNotes}
                  </p>
                )}
                {activeSection.id === 'about' && state.siteSettings.ownerMedia.src && (
                  <div className="mx-auto max-w-[240px] overflow-hidden rounded-[14px] border border-white/15 bg-[#07152C]">
                    <div className="aspect-[4/5] w-full overflow-hidden">
                      <MediaImage
                        src={state.siteSettings.ownerMedia.src}
                        alt={`${state.siteSettings.founderName || 'Sami Khan'} — ${state.siteSettings.founderRole || 'Founder / Owner'}`}
                        transform={state.siteSettings.ownerMedia.transform}
                        className="h-full w-full"
                      />
                    </div>
                    <div className="flex items-center justify-between gap-2 border-t border-white/10 px-3.5 py-2 text-xs">
                      <span className="font-bold text-white">
                        {state.siteSettings.founderName || 'Sami Khan'}
                      </span>
                      <span className="font-semibold text-[#D5A52B]">
                        {state.siteSettings.founderRole || 'Founder / Owner'}
                      </span>
                    </div>
                  </div>
                )}
                {activeSection.ctaLabel && (
                  <div className="pt-1">
                    <span className="inline-flex h-11 items-center rounded-[10px] bg-[#D5A52B] px-6 text-xs font-bold text-[#050D1B]">
                      {activeSection.ctaLabel}
                    </span>
                  </div>
                )}
              </div>

              <div className="flex justify-end gap-2">
                <Button type="button" variant="outlineLight" size="sm" onClick={() => setPreviewModalOpen(false)}>
                  Close Preview
                </Button>
                <Button to={activePageHeroDef?.path ?? '/'} variant="primary" size="sm">
                  Open Live {activePageHeroDef?.label ?? 'Homepage'}
                </Button>
              </div>
            </div>
          </div>,
          document.body,
        )}
    </div>
  );
}
