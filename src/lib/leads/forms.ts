/** Student forms opened from a lead's link. submit_lead_form in the database accepts the same fields and no others. */
export type FormKind = 'loan' | 'approval';
export const isFormKind = (v: string): v is FormKind => v === 'loan' || v === 'approval';
export const FORM_LABEL: Record<FormKind, string> = { loan: 'Loan application', approval: 'Approval document' };

export interface FormField { id: string; label: string; required?: boolean; type?: 'tel' | 'number'; options?: string[]; many?: string[]; long?: boolean }
const about: FormField[] = [
  { id: 'full_name', label: 'Full name', required: true },
  { id: 'phone', label: 'Mobile number', required: true, type: 'tel' },
  { id: 'city', label: 'City or district' },
  { id: 'course', label: 'Course' },
  { id: 'university', label: 'University' },
  { id: 'qualification', label: 'Highest qualification', options: ['Plus Two', 'Diploma', 'Degree', 'Post graduate', 'Other'] },
];
const closing: FormField[] = [
  { id: 'contact_time', label: 'Best time to call', options: ['Morning', 'Afternoon', 'Evening'] },
  { id: 'message', label: 'Anything else for your counsellor', long: true },
];
export const FORMS: Record<FormKind, { title: string; intro: string; agree: string; fields: FormField[] }> = {
  loan: {
    title: 'Education loan application',
    intro: 'Share a few details so your QuickEnrol counsellor can help you with an education loan.',
    agree: 'These details are correct, and QuickEnrol may contact me about my education loan.',
    fields: [
      ...about,
      { id: 'loan_amount', label: 'Loan amount needed (₹)', type: 'number' },
      { id: 'co_applicant', label: 'Co-applicant', options: ['Father', 'Mother', 'Husband or wife', 'Guardian', 'Not decided'] },
      { id: 'income_type', label: 'Co-applicant income', options: ['Salary', 'Business', 'Farming', 'Pension', 'Other'] },
      { id: 'documents', label: 'Documents you have ready', many: ['Class 10 marksheet', 'Plus Two marksheet', 'Degree marksheets', 'Admission letter', 'Co-applicant income proof', 'Passport size photo'] },
      ...closing,
    ],
  },
  approval: {
    title: 'Admission approval document',
    intro: 'Confirm your admission details and tell us which documents you have ready.',
    agree: 'These details are correct, and QuickEnrol may use them to prepare my admission.',
    fields: [
      ...about,
      { id: 'study_mode', label: 'Study mode', options: ['Regular', 'Online', 'Distance'] },
      { id: 'documents', label: 'Documents you have ready', many: ['Class 10 marksheet', 'Plus Two marksheet', 'Degree marksheets', 'Transfer certificate', 'Migration certificate', 'Passport size photo'] },
      ...closing,
    ],
  },
};
/** Submitted answers in form order, ready to show. */
export const answersOf = (kind: FormKind, data: Record<string, string>) =>
  FORMS[kind].fields.filter((f) => data[f.id]).map((f) => ({ id: f.id, label: f.label, value: f.id === 'loan_amount' ? `₹${Number(data[f.id]).toLocaleString('en-IN')}` : data[f.id] }));
