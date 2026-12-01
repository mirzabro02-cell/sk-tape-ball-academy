import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import {
  AlertCircle,
  Clock,
  ExternalLink,
  Info,
  Mail,
  MapPin,
  Phone,
  Share2,
} from 'lucide-react';
import { motion } from 'motion/react';
import { Link } from 'react-router-dom';
import { useAcademyState } from '@/src/context/AcademyStateContext';
import { useDocumentTitle } from '@/src/hooks/useDocumentTitle';
import { useReducedMotion } from '@/src/hooks/useReducedMotion';
import {
  containsUnsafeHtml,
  isValidEmailAddress,
  isValidPhoneNumber,
  sanitizeConfirmedText,
  sanitizeExternalUrl,
} from '@/src/utils/validation';
import { PageContainer } from '@/src/components/layout/PageContainer';
import { RevealSection } from '@/src/components/motion/MotionPrimitives';
import { Button } from '@/src/components/ui/Button';
import { Input } from '@/src/components/ui/Input';
import { buildMediaTransformStyle } from '@/src/components/ui/MediaImage';
import { Textarea } from '@/src/components/ui/Textarea';
import { WhatsAppCta } from '@/src/components/ui/WhatsAppCta';

interface ContactFormState {
  fullName: string;
  email: string;
  phone: string;
  subject: string;
  message: string;
}

type ContactErrors = Partial<Record<keyof ContactFormState, string>>;

const INITIAL_CONTACT: ContactFormState = {
  fullName: '',
  email: '',
  phone: '',
  subject: '',
  message: '',
};

export function ContactPage() {
  useDocumentTitle('Contact');
  const { state, getSafeWhatsAppHref } = useAcademyState();
  const { siteSettings } = state;
  const prefersReduced = useReducedMotion();

  const [form, setForm] = useState<ContactFormState>(INITIAL_CONTACT);
  const [errors, setErrors] = useState<ContactErrors>({});
  const [deliveryUnavailableNotice, setDeliveryUnavailableNotice] = useState(false);
  const [heroBgError, setHeroBgError] = useState(false);
  const [websiteTrap, setWebsiteTrap] = useState('');
  const formStartedAt = useRef(Date.now());

  const contactHeroBg = siteSettings.pageHeroBackgrounds?.contact;
  const contactHeroBgSrc = contactHeroBg?.src?.trim() || null;

  useEffect(() => {
    setHeroBgError(false);
  }, [contactHeroBgSrc]);

  const hasHeroBg = Boolean(contactHeroBgSrc) && !heroBgError;
  const academyName = sanitizeConfirmedText(siteSettings.academyName) || 'SK Tape Ball Academy';
  const locationText =
    sanitizeConfirmedText(siteSettings.locationText) || 'Sabzazar, Lahore, Pakistan';
  const launchedNote =
    sanitizeConfirmedText(siteSettings.launchedNote) || 'Launched 18 August 2024 in Faisalabad';

  const cleanPhone = sanitizeConfirmedText(siteSettings.phone);
  const cleanEmail = sanitizeConfirmedText(siteSettings.email);
  const cleanHours = sanitizeConfirmedText(siteSettings.trainingHours);
  const whatsappHref = getSafeWhatsAppHref();
  const safeMapHref = sanitizeExternalUrl(siteSettings.mapUrl);

  const activeSocials = [
    { id: 'facebook', label: 'Facebook', href: sanitizeExternalUrl(siteSettings.socials.facebook) },
    { id: 'instagram', label: 'Instagram', href: sanitizeExternalUrl(siteSettings.socials.instagram) },
    { id: 'youtube', label: 'YouTube', href: sanitizeExternalUrl(siteSettings.socials.youtube) },
    { id: 'tiktok', label: 'TikTok', href: sanitizeExternalUrl(siteSettings.socials.tiktok) },
  ].filter((item): item is { id: string; label: string; href: string } => Boolean(item.href));

  function updateField<K extends keyof ContactFormState>(field: K, value: ContactFormState[K]) {
    setForm((prev) => ({ ...prev, [field]: value }));
    if (errors[field]) {
      setErrors((prev) => {
        const next = { ...prev };
        delete next[field];
        return next;
      });
    }
    if (deliveryUnavailableNotice) {
      setDeliveryUnavailableNotice(false);
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (websiteTrap.trim() || Date.now() - formStartedAt.current < 2000) return;
    const nextErrors: ContactErrors = {};

    if (!form.fullName.trim() || form.fullName.trim().length < 2) {
      nextErrors.fullName = 'Please enter your full name.';
    }

    if (!form.email.trim()) {
      nextErrors.email = 'Email address is required.';
    } else if (!isValidEmailAddress(form.email)) {
      nextErrors.email = 'Please enter a valid email address.';
    }

    if (form.phone.trim() && !isValidPhoneNumber(form.phone)) {
      nextErrors.phone = 'Please enter a valid phone number (7–15 digits).';
    }

    if (!form.subject.trim()) {
      nextErrors.subject = 'Please enter an enquiry subject.';
    }

    if (!form.message.trim() || form.message.trim().length < 10) {
      nextErrors.message = 'Please enter a message of at least 10 characters.';
    }

    if (
      containsUnsafeHtml([
        form.fullName,
        form.email,
        form.phone,
        form.subject,
        form.message,
      ])
    ) {
      nextErrors.message = 'HTML tags (< or >) are not permitted.';
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      setDeliveryUnavailableNotice(false);
      return;
    }

    setErrors({});
    // No backend enquiry endpoint or email delivery service is configured yet;
    // leave the user's message intact and show a truthful delivery status notice.
    setDeliveryUnavailableNotice(true);
  }

  return (
    <div>
      {/* Full-Bleed Edge-to-Edge Hero Directly Beneath Navigation (Aligned to Home Hero) */}
      <section
        aria-labelledby="contact-hero-heading"
        className="relative w-full overflow-hidden border-b border-white/10 bg-gradient-to-br from-[#07152C] via-[#101D35] to-[#050D1B] text-white"
      >
        {hasHeroBg && contactHeroBgSrc ? (
          <div className="pointer-events-none absolute inset-0" aria-hidden="true">
            <img
              src={contactHeroBgSrc}
              alt=""
              loading="eager"
              decoding="async"
              referrerPolicy="no-referrer"
              onError={() => setHeroBgError(true)}
              style={buildMediaTransformStyle(contactHeroBg?.transform)}
              className="h-full w-full"
            />
            <div className="absolute inset-0 bg-gradient-to-r from-[#050D1B]/96 via-[#07152C]/88 to-[#07152C]/55 sm:via-[#07152C]/72 sm:to-[#07152C]/15" />
            <div className="absolute inset-0 bg-gradient-to-t from-[#050D1B]/80 via-transparent to-[#07152C]/35" />
          </div>
        ) : (
          <div className="pointer-events-none absolute inset-0" aria-hidden="true">
            <div
              className="absolute inset-0 opacity-40"
              style={{
                backgroundImage:
                  'linear-gradient(to right, rgba(255,255,255,0.04) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.04) 1px, transparent 1px)',
                backgroundSize: '64px 64px',
              }}
            />
            <div className="absolute -top-24 -right-24 h-72 w-72 rounded-full bg-[#D5A83C]/14 blur-3xl" />
            <div className="absolute -left-24 -bottom-24 h-64 w-64 rounded-full bg-[#1E3F73]/30 blur-3xl" />
            <div className="absolute bottom-0 left-0 right-0 h-[2px] bg-gradient-to-r from-transparent via-[#D5A83C]/60 to-transparent" />
          </div>
        )}

        <PageContainer className="relative z-10 flex min-h-[300px] sm:min-h-[360px] lg:min-h-[400px] items-center py-10 sm:py-14">
          <motion.div
            initial={prefersReduced ? false : { opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: prefersReduced ? 0 : 0.38, ease: [0.22, 1, 0.36, 1] }}
            className="max-w-xl space-y-4 sm:space-y-5"
          >
            <nav
              aria-label="Breadcrumb"
              className="flex items-center gap-2 text-xs font-medium text-[#C8D5E8]"
            >
              <Link to="/" className="hover:text-[#D5A83C] transition-colors">
                Home
              </Link>
              <span aria-hidden="true" className="text-white/40">
                /
              </span>
              <span className="text-[#D5A83C] font-semibold">Contact</span>
            </nav>

            <h1
              id="contact-hero-heading"
              className="font-display text-4xl sm:text-5xl lg:text-[3.75rem] font-extrabold uppercase leading-[0.95] tracking-tight text-white [text-wrap:balance] drop-shadow-[0_2px_14px_rgba(5,13,27,0.65)]"
            >
              Contact
            </h1>

            <div className="flex items-center gap-3">
              <span aria-hidden="true" className="h-[2px] w-7 bg-[#D5A83C]" />
              <span className="text-xs font-semibold uppercase tracking-[0.18em] text-[#D5A83C]">
                {academyName}
              </span>
            </div>

            <p className="max-w-lg text-sm sm:text-base lg:text-[17px] leading-relaxed text-[#E2E8F0] drop-shadow-[0_1px_8px_rgba(5,13,27,0.6)]">
              Academy enquiry form and confirmed location details in {locationText}.
            </p>
          </motion.div>
        </PageContainer>
      </section>

      <PageContainer className="mt-10 sm:mt-14">
        <RevealSection>
          <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:gap-10 lg:items-start">
            {/* Left Column (7 cols): Structured Enquiry Form */}
            <section
              aria-labelledby="contact-form-heading"
              className="lg:col-span-7 rounded-[18px] border border-[#E2E8F0] bg-white p-6 sm:p-9 shadow-[var(--shadow-card)] dark:border-white/12 dark:bg-[#0F213B] dark:shadow-none"
            >
              <div className="border-b border-[#E2E8F0] pb-5 space-y-1 dark:border-white/10">
                <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#C8202B] dark:text-[#D5A83C]">
                  Enquiry Form
                </p>
                <h2
                  id="contact-form-heading"
                  className="text-xl sm:text-2xl font-extrabold tracking-tight text-[#07152C] dark:text-white"
                >
                  Send an Enquiry
                </h2>
              </div>

              <form onSubmit={handleSubmit} noValidate className="relative mt-6 space-y-5">
                <input
                  type="text"
                  name="website"
                  value={websiteTrap}
                  onChange={(event) => setWebsiteTrap(event.target.value)}
                  autoComplete="off"
                  tabIndex={-1}
                  aria-hidden="true"
                  className="pointer-events-none absolute -left-[10000px] top-auto h-px w-px opacity-0"
                />
                <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                  <Input
                    label="Full Name"
                    placeholder="Enter your full name"
                    value={form.fullName}
                    onChange={(e) => updateField('fullName', e.target.value)}
                    error={errors.fullName}
                    required
                  />
                  <Input
                    label="Email Address"
                    type="email"
                    placeholder="you@example.com"
                    value={form.email}
                    onChange={(e) => updateField('email', e.target.value)}
                    error={errors.email}
                    required
                  />
                </div>

                <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                  <Input
                    label="Phone Number (Optional)"
                    type="tel"
                    placeholder="03XX XXXXXXX"
                    value={form.phone}
                    onChange={(e) => updateField('phone', e.target.value)}
                    error={errors.phone}
                  />
                  <Input
                    label="Subject"
                    placeholder="e.g., Admissions or Training Enquiry"
                    value={form.subject}
                    onChange={(e) => updateField('subject', e.target.value)}
                    error={errors.subject}
                    required
                  />
                </div>

                <Textarea
                  label="Message"
                  placeholder="Write your question or enquiry..."
                  value={form.message}
                  onChange={(e) => updateField('message', e.target.value)}
                  error={errors.message}
                  required
                />

                {Object.keys(errors).length > 0 && (
                  <div
                    role="alert"
                    className="flex items-start gap-2.5 rounded-[10px] border border-[#C8202B]/30 bg-[#C8202B]/10 px-4 py-3 text-sm text-[#C8202B] dark:text-[#FCA5A5]"
                  >
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>Please correct the highlighted fields above.</span>
                  </div>
                )}

                {deliveryUnavailableNotice && (
                  <div
                    role="status"
                    className="rounded-[12px] border border-[#D5A83C]/45 bg-[#FFFBEB] p-4 space-y-1.5 dark:border-[#D5A83C]/35 dark:bg-[#07152C]"
                  >
                    <div className="flex items-center gap-2 text-sm font-bold text-[#07152C] dark:text-white">
                      <Info className="h-4 w-4 shrink-0 text-[#8B6508] dark:text-[#D5A83C]" aria-hidden="true" />
                      <span>Online Enquiry Submission Not Yet Connected</span>
                    </div>
                    <p className="text-xs leading-relaxed text-[#475569] dark:text-[#C8D5E8]">
                      Your form entries are valid, but this website does not currently have a
                      configured backend enquiry endpoint or email delivery service, so your message
                      was not sent or saved.
                    </p>
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <Button type="submit" variant="primary" size="lg">
                    Send Enquiry
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="lg"
                    onClick={() => {
                      setForm(INITIAL_CONTACT);
                      setErrors({});
                      setDeliveryUnavailableNotice(false);
                    }}
                  >
                    Clear
                  </Button>
                </div>
              </form>
            </section>

            {/* Right Column (5 cols): Architectural Location Frame + Confirmed Admin Channels */}
            <aside aria-label="Confirmed academy details" className="lg:col-span-5 flex flex-col gap-5">
              {/* Architectural Location Frame */}
              <div className="relative overflow-hidden rounded-[18px] border border-[#E2E8F0] bg-[#F4F6FA] px-6 py-8 text-center dark:border-white/12 dark:bg-[#07152C]">
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-0 top-1/2 h-px bg-[#07152C]/[0.07] dark:bg-white/[0.06]"
                />
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-y-0 left-1/2 w-px bg-[#07152C]/[0.07] dark:bg-white/[0.06]"
                />
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute top-3 left-3 h-2.5 w-2.5 border-t-2 border-l-2 border-[#D5A83C]/70"
                />
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute bottom-3 right-3 h-2.5 w-2.5 border-b-2 border-r-2 border-[#D5A83C]/70"
                />

                <div className="relative z-10 flex flex-col items-center space-y-3">
                  <div className="flex h-12 w-12 items-center justify-center rounded-full border border-[#D5A83C]/70 bg-white shadow-xs dark:bg-[#0F213B]">
                    <MapPin className="h-5 w-5 text-[#07152C] dark:text-[#D5A83C]" aria-hidden="true" />
                  </div>

                  <div className="space-y-1">
                    <p className="text-[11px] font-mono font-semibold uppercase tracking-[0.18em] text-[#8B6508] dark:text-[#D5A83C]">
                      Operating Location
                    </p>
                    <p className="text-base font-bold text-[#07152C] dark:text-white">
                      {locationText}
                    </p>
                    <p className="text-xs text-[#475569] dark:text-[#B4C4DC]">{launchedNote}</p>
                  </div>

                  {safeMapHref && (
                    <a
                      href={safeMapHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-full bg-[#D5A83C] px-4 py-2 text-xs font-semibold text-[#050D1B] hover:bg-[#E1B63E]"
                    >
                      <span>Open Google Maps</span>
                      <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                    </a>
                  )}
                </div>
              </div>

              {/* Confirmed Channel Blocks (Missing fields remain strictly hidden) */}
              <div className="space-y-3.5">
                <ChannelBlock
                  icon={<MapPin className="h-4 w-4 text-[#8B6508] dark:text-[#D5A83C]" aria-hidden="true" />}
                  kicker="Location"
                  title="Operating Area"
                  detail={locationText}
                />

                {cleanPhone && (
                  <ChannelBlock
                    icon={<Phone className="h-4 w-4 text-[#8B6508] dark:text-[#D5A83C]" aria-hidden="true" />}
                    kicker="Phone"
                    title="Academy Telephone"
                  >
                    <a
                      href={`tel:${cleanPhone.replace(/\s+/g, '')}`}
                      className="text-sm font-medium text-[#07152C] hover:text-[#C8202B] underline-offset-2 hover:underline dark:text-[#E2E8F0] dark:hover:text-[#D5A83C]"
                    >
                      {cleanPhone}
                    </a>
                  </ChannelBlock>
                )}

                {cleanEmail && (
                  <ChannelBlock
                    icon={<Mail className="h-4 w-4 text-[#8B6508] dark:text-[#D5A83C]" aria-hidden="true" />}
                    kicker="Email"
                    title="Official Email"
                  >
                    <a
                      href={`mailto:${cleanEmail}`}
                      className="text-sm font-medium text-[#07152C] hover:text-[#C8202B] underline-offset-2 hover:underline dark:text-[#E2E8F0] dark:hover:text-[#D5A83C]"
                    >
                      {cleanEmail}
                    </a>
                  </ChannelBlock>
                )}

                {cleanHours && (
                  <ChannelBlock
                    icon={<Clock className="h-4 w-4 text-[#8B6508] dark:text-[#D5A83C]" aria-hidden="true" />}
                    kicker="Schedule"
                    title="Training Hours"
                    detail={cleanHours}
                  />
                )}

                {whatsappHref && (
                  <div className="rounded-[14px] border border-[#E2E8F0] bg-white p-4 space-y-2.5 dark:border-white/12 dark:bg-[#0F213B]">
                    <p className="text-[11px] font-mono font-semibold uppercase tracking-[0.16em] text-[#64748B] dark:text-[#9EB2CE]">
                      WhatsApp
                    </p>
                    <WhatsAppCta variant="banner" />
                  </div>
                )}

                {activeSocials.length > 0 && (
                  <div className="rounded-[14px] border border-[#E2E8F0] bg-white p-4 space-y-3 dark:border-white/12 dark:bg-[#0F213B]">
                    <p className="text-[11px] font-mono font-semibold uppercase tracking-[0.16em] text-[#64748B] dark:text-[#9EB2CE]">
                      Official Social Channels
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {activeSocials.map((social) => (
                        <a
                          key={social.id}
                          href={social.href}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 rounded-[8px] border border-[#E2E8F0] bg-[#F4F6FA] px-3 py-2 text-xs font-semibold text-[#07152C] hover:border-[#D5A83C] dark:border-white/12 dark:bg-[#07152C] dark:text-white"
                        >
                          <Share2 className="h-3.5 w-3.5 text-[#8B6508] dark:text-[#D5A83C]" aria-hidden="true" />
                          <span>{social.label}</span>
                        </a>
                      ))}
                    </div>
                  </div>
                )}

                {!cleanPhone && !cleanEmail && !whatsappHref && (
                  <p className="rounded-[14px] border border-[#E2E8F0] bg-[#F4F6FA] px-4 py-3.5 text-xs leading-relaxed text-[#475569] dark:border-white/12 dark:bg-[#0F213B] dark:text-[#C8D5E8]">
                    Additional contact channels such as phone, WhatsApp, email, and training hours
                    will appear here once published by academy administration.
                  </p>
                )}
              </div>
            </aside>
          </div>
        </RevealSection>
      </PageContainer>
    </div>
  );
}

interface ChannelBlockProps {
  icon: ReactNode;
  kicker: string;
  title: string;
  detail?: string;
  children?: ReactNode;
}

function ChannelBlock({ icon, kicker, title, detail, children }: ChannelBlockProps) {
  return (
    <div className="flex items-start gap-4 rounded-[14px] border border-[#E2E8F0] bg-white p-4 sm:p-5 dark:border-white/12 dark:bg-[#0F213B]">
      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px] bg-[#07152C]">
        {icon}
      </div>
      <div className="min-w-0 space-y-0.5">
        <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-[#64748B] dark:text-[#9EB2CE]">
          {kicker}
        </p>
        <p className="text-sm font-bold text-[#07152C] dark:text-white">{title}</p>
        {detail && <p className="text-sm text-[#475569] dark:text-[#C8D5E8]">{detail}</p>}
        {children}
      </div>
    </div>
  );
}
