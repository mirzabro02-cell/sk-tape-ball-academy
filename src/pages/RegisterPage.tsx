import { useMemo, useRef, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AlertCircle } from 'lucide-react';
import { CONFIRMED_PROGRAM_IDS, useAcademyState } from '@/src/context/AcademyStateContext';
import { TRAINING_PROGRAMS_DATA } from '@/src/data/academyInfo';
import {
  EXPERIENCE_OPTIONS,
  GENDER_OPTIONAL_OPTIONS,
  PREFERRED_BATCH_OPTIONS,
  PROGRAM_SELECT_OPTIONS,
  RELATIONSHIP_OPTIONS,
} from '@/src/data/admissionsContent';
import { useDocumentTitle } from '@/src/hooks/useDocumentTitle';
import {
  calculateAgeFromDob,
  isValidCnic,
  isValidEmailAddress,
  isValidPhoneNumber,
  normalizeCnic,
  sanitizeConfirmedText,
  sanitizeEditableCmsText,
} from '@/src/utils/validation';
import { PageContainer } from '@/src/components/layout/PageContainer';
import { Button } from '@/src/components/ui/Button';
import { Card } from '@/src/components/ui/Card';
import { Input } from '@/src/components/ui/Input';
import { PageHero } from '@/src/components/ui/PageHero';
import { Select } from '@/src/components/ui/Select';
import { Textarea } from '@/src/components/ui/Textarea';

interface RegistrationFormState {
  studentName: string;
  dateOfBirth: string;
  gender: string;
  studentPhone: string;
  studentEmail: string;
  cityArea: string;
  guardianName: string;
  relationship: string;
  guardianPhone: string;
  whatsappNumber: string;
  guardianEmail: string;
  cnic: string;
  selectedProgram: string;
  previousExperience: string;
  preferredBatch: string;
  additionalMessage: string;
  guardianConsent: boolean;
  privacyConsent: boolean;
  photographyConsent: boolean;
}

type FormErrors = Partial<Record<keyof RegistrationFormState, string>>;

const INITIAL_STATE: RegistrationFormState = {
  studentName: '',
  dateOfBirth: '',
  gender: '',
  studentPhone: '',
  studentEmail: '',
  cityArea: '',
  guardianName: '',
  relationship: '',
  guardianPhone: '',
  whatsappNumber: '',
  guardianEmail: '',
  cnic: '',
  selectedProgram: '',
  previousExperience: '',
  preferredBatch: '',
  additionalMessage: '',
  guardianConsent: false,
  privacyConsent: false,
  photographyConsent: false,
};

const CORE_OPTION_TO_ID: Record<string, string> = {
  'fitness-agility': 'prog-fitness',
  batting: 'prog-batting',
  'fast-bowling': 'prog-bowling',
  fielding: 'prog-fielding',
};

export function RegisterPage() {
  useDocumentTitle('Student Registration');
  const navigate = useNavigate();
  const { state, submitAdmission } = useAcademyState();

  const [form, setForm] = useState<RegistrationFormState>(INITIAL_STATE);
  const [errors, setErrors] = useState<FormErrors>({});
  const [submissionError, setSubmissionError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [websiteTrap, setWebsiteTrap] = useState('');
  const formStartedAt = useRef(Date.now());

  const programSelectOptions = useMemo(() => {
    const coreFiltered = PROGRAM_SELECT_OPTIONS.filter((opt) => {
      if (!opt.value) return true;
      const mappedId = CORE_OPTION_TO_ID[opt.value];
      if (!mappedId) return false;
      const cmsRecord = state.programs.find((p) => p.id === mappedId);
      return cmsRecord ? cmsRecord.published !== false : true;
    });

    const extraPublished = state.programs
      .filter((p) => !CONFIRMED_PROGRAM_IDS.has(p.id) && p.published === true)
      .map((p) => ({
        label: sanitizeConfirmedText(p.title),
        value: p.id,
      }))
      .filter((opt) => Boolean(opt.label));

    return [...coreFiltered, ...extraPublished];
  }, [state.programs]);

  const calculatedAge = useMemo(
    () => calculateAgeFromDob(form.dateOfBirth),
    [form.dateOfBirth],
  );
  const isMinor = calculatedAge !== null && calculatedAge < 18;

  function updateField<K extends keyof RegistrationFormState>(
    field: K,
    value: RegistrationFormState[K],
  ) {
    setForm((prev) => ({ ...prev, [field]: value }));
    setSubmissionError(null);
    if (errors[field]) {
      setErrors((prev) => {
        const next = { ...prev };
        delete next[field];
        return next;
      });
    }
  }

  function validateForm(): FormErrors {
    const nextErrors: FormErrors = {};

    if (!form.studentName.trim() || form.studentName.trim().length < 2) {
      nextErrors.studentName = 'Please enter the student’s full name.';
    }

    if (!form.dateOfBirth) {
      nextErrors.dateOfBirth = 'Date of birth is required.';
    } else if (calculatedAge === null) {
      nextErrors.dateOfBirth = 'Please enter a valid past date of birth.';
    }

    if (form.studentPhone.trim() && !isValidPhoneNumber(form.studentPhone)) {
      nextErrors.studentPhone = 'Please enter a valid contact phone number (7–15 digits).';
    }

    if (form.studentEmail.trim() && !isValidEmailAddress(form.studentEmail)) {
      nextErrors.studentEmail = 'Please enter a valid student email address.';
    }

    if (!form.cityArea.trim()) {
      nextErrors.cityArea = 'Please enter your city or neighborhood area.';
    }

    if (!form.guardianName.trim() || form.guardianName.trim().length < 2) {
      nextErrors.guardianName = 'Guardian / emergency contact full name is required.';
    }

    if (!form.relationship) {
      nextErrors.relationship = 'Please select the relationship with the student.';
    }

    if (!form.guardianPhone.trim()) {
      nextErrors.guardianPhone = 'Guardian contact number is required.';
    } else if (!isValidPhoneNumber(form.guardianPhone)) {
      nextErrors.guardianPhone = 'Enter a valid phone number (7–15 digits).';
    }

    if (!form.whatsappNumber.trim()) {
      nextErrors.whatsappNumber = 'WhatsApp number is required.';
    } else if (!isValidPhoneNumber(form.whatsappNumber)) {
      nextErrors.whatsappNumber = 'Enter a valid WhatsApp number (7–15 digits).';
    }

    if (form.guardianEmail.trim() && !isValidEmailAddress(form.guardianEmail)) {
      nextErrors.guardianEmail = 'Please enter a valid guardian email address.';
    }

    if (!form.cnic.trim()) {
      nextErrors.cnic =
        '13-digit CNIC is required (enter applicant’s own CNIC if available, otherwise parent/guardian CNIC).';
    } else if (!isValidCnic(form.cnic)) {
      nextErrors.cnic = 'Enter a valid 13-digit CNIC (e.g., 35202-1234567-1 or 3520212345671).';
    }

    if (!form.selectedProgram) {
      nextErrors.selectedProgram = 'Please select a training program.';
    }

    if (!form.previousExperience) {
      nextErrors.previousExperience = 'Please select previous cricket experience.';
    }

    if (!form.preferredBatch) {
      nextErrors.preferredBatch = 'Please choose a preferred training window.';
    }

    if (isMinor && !form.guardianConsent) {
      nextErrors.guardianConsent =
        'Guardian consent is mandatory for applicants under 18 years of age.';
    }

    if (!form.privacyConsent) {
      nextErrors.privacyConsent = 'You must agree to the Privacy and Admission policies to continue.';
    }

    return nextErrors;
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmissionError(null);
    if (websiteTrap.trim()) return;
    if (Date.now() - formStartedAt.current < 2000) {
      setSubmissionError('Please wait a moment before submitting the application.');
      return;
    }
    const validationErrors = validateForm();
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      return;
    }

    setErrors({});
    setIsSubmitting(true);

    try {
      const matchedStaticProgram = TRAINING_PROGRAMS_DATA.find(
        (p) => p.slug === form.selectedProgram,
      );
      const matchedAdminProgram = state.programs.find((p) => p.id === form.selectedProgram);
      const programLabel =
        matchedStaticProgram?.title ?? matchedAdminProgram?.title ?? form.selectedProgram;
      const studentName = form.studentName.trim();

      const res = await submitAdmission({
        studentName,
        dateOfBirth: form.dateOfBirth,
        age: calculatedAge ?? 0,
        isMinor,
        gender: form.gender,
        cityArea: form.cityArea.trim(),
        studentPhone: form.studentPhone.trim(),
        studentEmail: form.studentEmail.trim(),
        guardianName: form.guardianName.trim(),
        relationship: form.relationship,
        guardianPhone: form.guardianPhone.trim(),
        whatsappNumber: form.whatsappNumber.trim(),
        guardianEmail: form.guardianEmail.trim(),
        cnic: normalizeCnic(form.cnic),
        requestedProgram: programLabel,
        previousExperience: form.previousExperience,
        preferredBatch: form.preferredBatch,
        additionalMessage: form.additionalMessage.trim(),
        guardianConsent: form.guardianConsent,
        privacyConsent: form.privacyConsent,
        photographyConsent: form.photographyConsent,
      });

      if (!res.ok || !res.data) {
        setSubmissionError(
          res.error ??
            'Could not save registration right now. Please verify database connectivity or contact admissions.',
        );
        return;
      }

      navigate('/registration-confirmation', {
        state: {
          confirmed: true,
          trackingCode: res.data.trackingCode,
          studentName,
          localOnly: res.localOnly === true,
        },
      });
    } finally {
      setIsSubmitting(false);
    }
  }

  const registerSection = state.websiteSections.find((s) => s.id === 'register');
  const heroKicker = sanitizeEditableCmsText(registerSection?.subheadline, 'Academy Admissions');
  const heroTitle = sanitizeEditableCmsText(registerSection?.headline, 'Student Registration');
  const heroDescription = sanitizeEditableCmsText(
    registerSection?.bodyNotes,
    'Complete student, guardian, and training preferences below to submit an admission application for SK Tape Ball Academy.',
  );

  return (
    <div>
      <PageHero
        pageKey="register"
        breadcrumbs={[
          { label: 'Home', to: '/' },
          { label: 'Admissions', to: '/admissions' },
          { label: 'Student Registration' },
        ]}
        kicker={heroKicker}
        title={heroTitle}
        description={heroDescription}
        actions={
          <>
            <Button to="/admissions" variant="outlineLight" size="lg" shape="pill">
              View Admissions Guide
            </Button>
            <Button to="/application-status" variant="outlineLight" size="lg" shape="pill">
              Track Application
            </Button>
          </>
        }
      />

      <PageContainer className="mt-10 sm:mt-14">
        <form onSubmit={handleSubmit} noValidate className="relative space-y-8">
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
        {/* Section 1: Student Information */}
        <Card padding="lg" className="space-y-6">
          <div className="border-b border-[#E2E8F0] pb-4 dark:border-white/10">
            <p className="text-xs font-bold uppercase tracking-wider text-[#C8202B] dark:text-[#D5A52B]">
              Section 01
            </p>
            <h2 className="mt-1 text-xl font-bold text-[#07152C] dark:text-white">
              Student Information
            </h2>
          </div>

          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
            <Input
              label="Student Full Name"
              placeholder="Enter student full name"
              value={form.studentName}
              onChange={(e) => updateField('studentName', e.target.value)}
              error={errors.studentName}
              required
            />

            <div className="space-y-1.5">
              <Input
                label="Date of Birth"
                type="date"
                max={new Date().toISOString().split('T')[0]}
                value={form.dateOfBirth}
                onChange={(e) => updateField('dateOfBirth', e.target.value)}
                error={errors.dateOfBirth}
                required
              />
              {calculatedAge !== null && (
                <p className="text-xs font-medium text-[#07152C] dark:text-white">
                  Calculated Age: <span className="font-bold tabular-nums">{calculatedAge}</span> years{' '}
                  <span className="text-[#64748B] dark:text-[#7F95B8]">
                    ({isMinor ? 'Under 18 — Guardian consent required below' : 'Adult applicant (18+)'})
                  </span>
                </p>
              )}
            </div>

            <Select
              label="Gender (Optional)"
              options={GENDER_OPTIONAL_OPTIONS}
              value={form.gender}
              onChange={(e) => updateField('gender', e.target.value)}
            />

            <Input
              label="City / Area"
              placeholder="e.g., Sabzazar, Lahore"
              value={form.cityArea}
              onChange={(e) => updateField('cityArea', e.target.value)}
              error={errors.cityArea}
              required
            />

            <Input
              label="Student Contact Number (Optional)"
              type="tel"
              placeholder="03XX XXXXXXX"
              value={form.studentPhone}
              onChange={(e) => updateField('studentPhone', e.target.value)}
              error={errors.studentPhone}
            />

            <Input
              label="Student Email (Optional)"
              type="email"
              placeholder="student@example.com"
              value={form.studentEmail}
              onChange={(e) => updateField('studentEmail', e.target.value)}
              error={errors.studentEmail}
            />
          </div>
        </Card>

        {/* Section 2: Guardian Information */}
        <Card padding="lg" className="space-y-6">
          <div className="border-b border-[#E2E8F0] pb-4 dark:border-white/10">
            <p className="text-xs font-bold uppercase tracking-wider text-[#C8202B] dark:text-[#D5A52B]">
              Section 02
            </p>
            <h2 className="mt-1 text-xl font-bold text-[#07152C] dark:text-white">
              Guardian / Primary Contact Information
            </h2>
          </div>

          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
            <Input
              label="Guardian / Primary Contact Name"
              placeholder="Parent, guardian, or adult applicant name"
              value={form.guardianName}
              onChange={(e) => updateField('guardianName', e.target.value)}
              error={errors.guardianName}
              required
            />

            <Select
              label="Relationship with Student"
              options={RELATIONSHIP_OPTIONS}
              value={form.relationship}
              onChange={(e) => updateField('relationship', e.target.value)}
              error={errors.relationship}
              required
            />

            <Input
              label="Contact Phone Number"
              type="tel"
              placeholder="03XX XXXXXXX"
              value={form.guardianPhone}
              onChange={(e) => updateField('guardianPhone', e.target.value)}
              error={errors.guardianPhone}
              required
            />

            <Input
              label="WhatsApp Number"
              type="tel"
              placeholder="WhatsApp contact number"
              value={form.whatsappNumber}
              onChange={(e) => updateField('whatsappNumber', e.target.value)}
              error={errors.whatsappNumber}
              required
            />

            <Input
              label="Guardian Email (Optional)"
              type="email"
              placeholder="guardian@example.com"
              value={form.guardianEmail}
              onChange={(e) => updateField('guardianEmail', e.target.value)}
              error={errors.guardianEmail}
            />

            <Input
              label="CNIC Number (Own CNIC or Parent/Guardian CNIC)"
              type="text"
              inputMode="numeric"
              autoComplete="off"
              maxLength={15}
              placeholder="35202-1234567-1"
              helperText="Valid for all ages (18+ or under 18). Enter the student’s own 13-digit CNIC if available; otherwise enter a parent or guardian’s 13-digit CNIC (hyphens optional)."
              value={form.cnic}
              onChange={(e) => updateField('cnic', e.target.value)}
              error={errors.cnic}
              required
            />
          </div>
        </Card>

        {/* Section 3: Training Information */}
        <Card padding="lg" className="space-y-6">
          <div className="border-b border-[#E2E8F0] pb-4 dark:border-white/10">
            <p className="text-xs font-bold uppercase tracking-wider text-[#C8202B] dark:text-[#D5A52B]">
              Section 03
            </p>
            <h2 className="mt-1 text-xl font-bold text-[#07152C] dark:text-white">
              Training Preferences
            </h2>
          </div>

          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
            <Select
              label="Selected Training Program"
              options={programSelectOptions}
              value={form.selectedProgram}
              onChange={(e) => updateField('selectedProgram', e.target.value)}
              error={errors.selectedProgram}
              required
            />

            <Select
              label="Previous Cricket Experience"
              options={EXPERIENCE_OPTIONS}
              value={form.previousExperience}
              onChange={(e) => updateField('previousExperience', e.target.value)}
              error={errors.previousExperience}
              required
            />

            <div className="sm:col-span-2">
              <Select
                label="Preferred Training Window"
                options={PREFERRED_BATCH_OPTIONS}
                value={form.preferredBatch}
                onChange={(e) => updateField('preferredBatch', e.target.value)}
                error={errors.preferredBatch}
                helperText="Exact batch lane and schedule timings are confirmed after registration review."
                required
              />
            </div>

            <div className="sm:col-span-2">
              <Textarea
                label="Additional Message (Optional)"
                placeholder="Share preferred batting/bowling role, fitness goals, or schedule notes..."
                value={form.additionalMessage}
                onChange={(e) => updateField('additionalMessage', e.target.value)}
              />
            </div>
          </div>
        </Card>

        {/* Section 4: Consent */}
        <Card padding="lg" className="space-y-5">
          <div className="border-b border-[#E2E8F0] pb-4 dark:border-white/10">
            <p className="text-xs font-bold uppercase tracking-wider text-[#C8202B] dark:text-[#D5A52B]">
              Section 04
            </p>
            <h2 className="mt-1 text-xl font-bold text-[#07152C] dark:text-white">
              Consent &amp; Policies
            </h2>
          </div>

          <div className="space-y-4">
            {isMinor && (
              <div className="rounded-[12px] border border-[#D5A52B] bg-[#D5A52B]/10 p-4 space-y-2">
                <label className="flex items-start gap-3 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.guardianConsent}
                    onChange={(e) => updateField('guardianConsent', e.target.checked)}
                    className="mt-1 h-4 w-4 rounded border-[#07152C] accent-[#D5A52B]"
                  />
                  <span className="text-sm text-[#07152C] dark:text-white">
                    <strong className="font-semibold">
                      Guardian Consent (Required for Under-18 Applicants):
                    </strong>{' '}
                    As parent or legal guardian of this minor applicant (age {calculatedAge}), I
                    consent to their evaluation and participation under{' '}
                    {state.legalDocuments.some(
                      (doc) => doc.slug === 'child-safety' && doc.published,
                    ) ? (
                      <>
                        the{' '}
                        <Link
                          to="/child-safety"
                          className="underline font-semibold hover:text-[#C8202B] dark:hover:text-[#D5A52B]"
                        >
                          Child Safety Policy
                        </Link>
                      </>
                    ) : (
                      'academy safety and guardian guidelines'
                    )}
                    .
                  </span>
                </label>
                {errors.guardianConsent && (
                  <p className="text-xs font-semibold text-[#C8202B] dark:text-[#F87171]">
                    {errors.guardianConsent}
                  </p>
                )}
              </div>
            )}

            <div className="space-y-1.5">
              <label className="flex items-start gap-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.privacyConsent}
                  onChange={(e) => updateField('privacyConsent', e.target.checked)}
                  className="mt-1 h-4 w-4 rounded border-[#07152C] accent-[#D5A52B]"
                />
                <span className="text-sm text-[#07152C] dark:text-[#E2E8F0]">
                  I confirm the accuracy of these registration details
                  {state.legalDocuments.some(
                    (doc) => doc.slug === 'privacy-policy' && doc.published,
                  ) ||
                  state.legalDocuments.some(
                    (doc) => doc.slug === 'admission-policy' && doc.published,
                  ) ? (
                    <>
                      {' '}
                      and agree to the{' '}
                      {state.legalDocuments.some(
                        (doc) => doc.slug === 'privacy-policy' && doc.published,
                      ) && (
                        <Link
                          to="/privacy-policy"
                          className="underline font-semibold hover:text-[#C8202B] dark:hover:text-[#D5A52B]"
                        >
                          Privacy Policy
                        </Link>
                      )}
                      {state.legalDocuments.some(
                        (doc) => doc.slug === 'privacy-policy' && doc.published,
                      ) &&
                        state.legalDocuments.some(
                          (doc) => doc.slug === 'admission-policy' && doc.published,
                        ) &&
                        ' and '}
                      {state.legalDocuments.some(
                        (doc) => doc.slug === 'admission-policy' && doc.published,
                      ) && (
                        <Link
                          to="/admission-policy"
                          className="underline font-semibold hover:text-[#C8202B] dark:hover:text-[#D5A52B]"
                        >
                          Admission Policy
                        </Link>
                      )}
                    </>
                  ) : (
                    ' and consent to academy admission review and communication'
                  )}
                  . <span className="text-[#C8202B] dark:text-[#F87171]">*</span>
                </span>
              </label>
              {errors.privacyConsent && (
                <p className="text-xs font-semibold text-[#C8202B] dark:text-[#F87171]">
                  {errors.privacyConsent}
                </p>
              )}
            </div>

            <div className="rounded-[12px] border border-[#E2E8F0] bg-[#F5F7FA] p-4 dark:border-white/10 dark:bg-[#07152C]">
              <label className="flex items-start gap-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.photographyConsent}
                  onChange={(e) => updateField('photographyConsent', e.target.checked)}
                  className="mt-1 h-4 w-4 rounded border-[#07152C] accent-[#D5A52B]"
                />
                <span className="text-sm text-[#475569] dark:text-[#B4C4DC]">
                  <strong className="text-[#07152C] dark:text-white">
                    Optional Photography Consent:
                  </strong>{' '}
                  I allow SK Tape Ball Academy to capture training photos or clips
                  {state.legalDocuments.some(
                    (doc) => doc.slug === 'photography-consent' && doc.published,
                  ) ? (
                    <>
                      {' '}
                      per the{' '}
                      <Link
                        to="/photography-consent"
                        className="underline font-semibold text-[#07152C] hover:text-[#C8202B] dark:text-white dark:hover:text-[#D5A52B]"
                      >
                        Photography Consent Policy
                      </Link>
                    </>
                  ) : null}
                  . (Optional — declining does not affect admission.)
                </span>
              </label>
            </div>
          </div>

          {Object.keys(errors).length > 0 && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-[10px] border border-[#C8202B]/30 bg-[#C8202B]/10 px-4 py-3 text-sm text-[#C8202B] dark:text-[#FCA5A5]"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Please review and resolve the highlighted validation errors above.</span>
            </div>
          )}

          {submissionError && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-[10px] border border-[#C8202B]/35 bg-[#C8202B]/10 px-4 py-3 text-sm text-[#C8202B] dark:text-[#FCA5A5]"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{submissionError}</span>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            <div className="flex flex-wrap items-center gap-3">
              <Button type="submit" variant="primary" size="lg" disabled={isSubmitting}>
                {isSubmitting ? 'Submitting Application...' : 'Submit Application'}
              </Button>
              <Button
                type="button"
                variant="outline"
                size="lg"
                onClick={() => {
                  setForm(INITIAL_STATE);
                  setErrors({});
                }}
              >
                Clear Form
              </Button>
            </div>

            <div className="flex flex-wrap items-center gap-4 text-sm">
              <Link
                to="/application-status"
                className="font-semibold text-[#07152C] underline-offset-4 hover:text-[#C8202B] hover:underline dark:text-[#D5A52B] dark:hover:text-white"
              >
                Track Application
              </Link>
            </div>
          </div>
        </Card>
        </form>
      </PageContainer>
    </div>
  );
}
