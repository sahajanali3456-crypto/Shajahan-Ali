import { Lang } from '../types/store';
import { STORE_INFO } from '../data/storeConfig';

export const GOOGLE_FORM_MIME = 'application/vnd.google-apps.form';

export interface GoogleFormFileSummary {
  id: string;
  name: string;
  modifiedTime?: string;
  webViewLink?: string;
}

export type GoogleFormQuestionType =
  | 'SHORT_TEXT'
  | 'PARAGRAPH'
  | 'RADIO'
  | 'CHECKBOX'
  | 'SCALE';

export interface FormQuestionBlueprint {
  title: string;
  type: GoogleFormQuestionType;
  required?: boolean;
  options?: string[];
  scaleLow?: number;
  scaleHigh?: number;
  lowLabel?: string;
  highLabel?: string;
}

export interface StoreFormTemplate {
  id: 'customer-feedback' | 'product-bulk-request' | 'retailer-onboarding';
  title: string;
  description: string;
  questions: FormQuestionBlueprint[];
}

export interface GoogleFormItem {
  itemId?: string;
  title?: string;
  description?: string;
  questionItem?: {
    question?: {
      questionId?: string;
      required?: boolean;
      textQuestion?: { paragraph?: boolean };
      choiceQuestion?: {
        type?: 'RADIO' | 'CHECKBOX' | 'DROP_DOWN';
        options?: { value?: string }[];
      };
      scaleQuestion?: {
        low?: number;
        high?: number;
        lowLabel?: string;
        highLabel?: string;
      };
    };
  };
}

export interface GoogleFormDetail {
  formId: string;
  info?: {
    title?: string;
    description?: string;
    documentTitle?: string;
  };
  responderUri?: string;
  revisionId?: string;
  items?: GoogleFormItem[];
}

export interface GoogleFormAnswerValue {
  questionId?: string;
  textAnswers?: {
    answers?: { value?: string }[];
  };
}

export interface GoogleFormResponse {
  responseId: string;
  createTime?: string;
  lastSubmittedTime?: string;
  respondentEmail?: string;
  answers?: Record<string, GoogleFormAnswerValue>;
}

export interface ParsedFormResponseRow {
  responseId: string;
  submittedAt: string;
  respondentEmail: string;
  answers: { questionId: string; questionTitle: string; value: string }[];
}

/**
 * Safely extracts a Google Form ID from either a raw ID or a full Google Forms URL.
 */
export function extractGoogleFormId(rawInput: string): string {
  const trimmed = String(rawInput || '').trim();
  if (!trimmed) return '';

  const urlMatch = trimmed.match(/\/forms\/d\/(?:e\/)?([a-zA-Z0-9_-]{10,})/);
  if (urlMatch && urlMatch[1]) {
    return urlMatch[1];
  }

  if (/^[a-zA-Z0-9_-]{10,}$/.test(trimmed)) {
    return trimmed;
  }

  return '';
}

/**
 * Builds a Drive v3 query string listing non-trashed Google Forms owned/accessible by the user.
 */
export function buildFormsDriveListQuery(searchTerm?: string): string {
  const base = `mimeType = '${GOOGLE_FORM_MIME}' and trashed = false`;
  const cleanSearch = String(searchTerm || '').trim();
  if (!cleanSearch) return base;
  const escaped = cleanSearch.replace(/\\/g, '\\\\').replace(/'/g, "\\'");
  return `${base} and name contains '${escaped}'`;
}

/**
 * Converts a single FormQuestionBlueprint into a Google Forms v1 `createItem` batchUpdate request.
 */
export function buildCreateItemBatchRequest(
  question: FormQuestionBlueprint,
  index: number
): Record<string, unknown> {
  const title = question.title.trim();
  const required = Boolean(question.required);

  let questionPayload: Record<string, unknown>;

  if (question.type === 'PARAGRAPH') {
    questionPayload = {
      required,
      textQuestion: { paragraph: true },
    };
  } else if (question.type === 'RADIO' || question.type === 'CHECKBOX') {
    const cleanOptions = (question.options || [])
      .map((o) => o.trim())
      .filter(Boolean);
    const finalOptions = cleanOptions.length > 0 ? cleanOptions : ['Option 1', 'Option 2'];
    questionPayload = {
      required,
      choiceQuestion: {
        type: question.type,
        options: finalOptions.map((value) => ({ value })),
      },
    };
  } else if (question.type === 'SCALE') {
    const low = Math.max(0, Math.min(1, question.scaleLow ?? 1));
    const high = Math.max(2, Math.min(10, question.scaleHigh ?? 5));
    questionPayload = {
      required,
      scaleQuestion: {
        low,
        high,
        ...(question.lowLabel ? { lowLabel: question.lowLabel } : {}),
        ...(question.highLabel ? { highLabel: question.highLabel } : {}),
      },
    };
  } else {
    questionPayload = {
      required,
      textQuestion: { paragraph: false },
    };
  }

  return {
    createItem: {
      item: {
        title,
        questionItem: {
          question: questionPayload,
        },
      },
      location: { index },
    },
  };
}

/**
 * Builds the Google Forms v1 `batchUpdate` requests array to set description + add all template questions.
 */
export function buildBatchUpdateRequestsFromBlueprints(
  description: string,
  questions: FormQuestionBlueprint[]
): Record<string, unknown>[] {
  const requests: Record<string, unknown>[] = [];
  const trimmedDesc = String(description || '').trim();
  if (trimmedDesc) {
    requests.push({
      updateFormInfo: {
        info: {
          description: trimmedDesc,
        },
        updateMask: 'description',
      },
    });
  }

  questions.forEach((q, idx) => {
    if (q.title && q.title.trim()) {
      requests.push(buildCreateItemBatchRequest(q, idx));
    }
  });

  return requests;
}

/**
 * Parses Google Forms API responses by joining question IDs to the Form's item titles.
 */
export function parseGoogleFormResponses(
  form: GoogleFormDetail | null,
  responses: GoogleFormResponse[]
): ParsedFormResponseRow[] {
  const questionTitleById = new Map<string, string>();
  for (const item of form?.items || []) {
    const qId = item.questionItem?.question?.questionId;
    if (qId) {
      questionTitleById.set(qId, item.title || 'Untitled Question');
    }
  }

  return [...responses]
    .sort((a, b) => {
      const aTime = a.lastSubmittedTime || a.createTime || '';
      const bTime = b.lastSubmittedTime || b.createTime || '';
      return bTime.localeCompare(aTime);
    })
    .map((resp) => {
      const answersObj = resp.answers || {};
      const parsedAnswers = Object.entries(answersObj).map(([qId, ans]) => {
        const values = (ans?.textAnswers?.answers || [])
          .map((a) => a.value || '')
          .filter(Boolean);
        return {
          questionId: qId,
          questionTitle: questionTitleById.get(qId) || `Question (${qId})`,
          value: values.join(', ') || '—',
        };
      });

      return {
        responseId: resp.responseId,
        submittedAt: resp.lastSubmittedTime || resp.createTime || '',
        respondentEmail: resp.respondentEmail || '',
        answers: parsedAnswers,
      };
    });
}

/**
 * Builds a clean WhatsApp share URL so the Owner can send any Google Form to Jathigram customers.
 */
export function buildFormWhatsAppShareUrl(
  responderUri: string,
  formTitle: string,
  lang: Lang
): string {
  const safeUri = String(responderUri || '').trim();
  const text =
    lang === 'bn'
      ? `${STORE_INFO.nameBn} (${STORE_INFO.locationBn}) — অনুগ্রহ করে "${formTitle}" ফর্মটি পূরণ করুন: ${safeUri}`
      : `${STORE_INFO.name} (${STORE_INFO.location}) — Please fill out "${formTitle}": ${safeUri}`;
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}

/**
 * Store-specific 1-Click Google Form Templates for Shajahan Mini Super Store.
 */
export function getStoreFormTemplates(lang: Lang): StoreFormTemplate[] {
  if (lang === 'bn') {
    return [
      {
        id: 'customer-feedback',
        title: `${STORE_INFO.name} — ক্রেতা মতামত ও ডেলিভারি ফিডব্যাক`,
        description:
          'জাঠিগ্রামের ৫ কিমি এলাকার মধ্যে ৩০–৬০ মিনিটে আমাদের হোম ডেলিভারি ও পণ্যের মান সম্পর্কে আপনার মতামত জানান।',
        questions: [
          { title: 'আপনার নাম', type: 'SHORT_TEXT', required: true },
          { title: 'মোবাইল নম্বর', type: 'SHORT_TEXT', required: true },
          {
            title: '৩০–৬০ মিনিটে ডেলিভারি সার্ভিস কেমন ছিল?',
            type: 'SCALE',
            required: true,
            scaleLow: 1,
            scaleHigh: 5,
            lowLabel: 'খারাপ',
            highLabel: 'অসাধারণ',
          },
          {
            title: 'পণ্যের মান ও প্যাকিং কেমন ছিল?',
            type: 'RADIO',
            required: true,
            options: ['অসাধারণ', 'ভালো', 'মোটামুটি', 'আরও ভালো হওয়া দরকার'],
          },
          { title: 'কোন নতুন পণ্য দোকানে চান বা কোনো পরামর্শ?', type: 'PARAGRAPH', required: false },
        ],
      },
      {
        id: 'product-bulk-request',
        title: `${STORE_INFO.name} — নতুন পণ্য ও বাল্ক অর্ডার অনুরোধ`,
        description:
          'অনুষ্ঠান, বিয়ে বা মাসিক বাজারের বাল্ক অর্ডার অথবা নতুন পণ্যের অনুরোধ জানাতে ফর্মটি পূরণ করুন। যোগাযোগ: 8001700176',
        questions: [
          { title: 'ক্রেতার নাম', type: 'SHORT_TEXT', required: true },
          { title: 'মোবাইল / হোয়াটসঅ্যাপ নম্বর', type: 'SHORT_TEXT', required: true },
          { title: 'গ্রাম / ডেলিভারি ঠিকানা (জাঠিগ্রাম ৫ কিমি এলাকা)', type: 'SHORT_TEXT', required: true },
          { title: 'কোন কোন পণ্য এবং কত পরিমাণ লাগবে?', type: 'PARAGRAPH', required: true },
          {
            title: 'পেমেন্ট মাধ্যম',
            type: 'RADIO',
            required: true,
            options: ['Cash on Delivery (COD)', `UPI (${STORE_INFO.upiId})`, 'দোকানে এসে পিকআপ'],
          },
        ],
      },
      {
        id: 'retailer-onboarding',
        title: `${STORE_INFO.name} — পাইকারি রিটেইলার রেজিস্ট্রেশন ফর্ম`,
        description:
          'পাইকারি দরে মুদিখানা পণ্য নিতে আপনার দোকানের তথ্য দিন। অনুমোদনের পর আমাদের রিটেইলার পোর্টাল চালু করা হবে।',
        questions: [
          { title: 'দোকানের নাম', type: 'SHORT_TEXT', required: true },
          { title: 'মালিকের নাম', type: 'SHORT_TEXT', required: true },
          { title: 'মোবাইল নম্বর', type: 'SHORT_TEXT', required: true },
          { title: 'দোকানের ঠিকানা / বাজার', type: 'SHORT_TEXT', required: true },
          {
            title: 'কোন ক্যাটাগরির পণ্য বেশি লাগে?',
            type: 'CHECKBOX',
            required: true,
            options: ['চাল ও ডাল', 'সয়াবিন ও সরিষার তেল', 'চা, বিস্কুট ও স্ন্যাকস', 'মশলা ও লবণ', 'সাবান ও গৃহস্থালি পণ্য'],
          },
        ],
      },
    ];
  }

  return [
    {
      id: 'customer-feedback',
      title: `${STORE_INFO.name} — Customer & Delivery Feedback`,
      description:
        'Share your feedback on our 30–60 minute home delivery within 5 km of Jathigram and product quality.',
      questions: [
        { title: 'Customer Name', type: 'SHORT_TEXT', required: true },
        { title: 'Mobile Number', type: 'SHORT_TEXT', required: true },
        {
          title: 'How was our 30–60 minute delivery speed?',
          type: 'SCALE',
          required: true,
          scaleLow: 1,
          scaleHigh: 5,
          lowLabel: 'Slow',
          highLabel: 'Super Fast',
        },
        {
          title: 'How was product freshness & packing quality?',
          type: 'RADIO',
          required: true,
          options: ['Excellent', 'Good', 'Average', 'Needs Improvement'],
        },
        {
          title: 'Any new products you want us to stock or suggestions?',
          type: 'PARAGRAPH',
          required: false,
        },
      ],
    },
    {
      id: 'product-bulk-request',
      title: `${STORE_INFO.name} — New Product & Bulk Order Request`,
      description:
        'Request new grocery items or submit event/monthly bulk orders for Jathigram & nearby villages. Support: 8001700176',
      questions: [
        { title: 'Customer Name', type: 'SHORT_TEXT', required: true },
        { title: 'Mobile / WhatsApp Number', type: 'SHORT_TEXT', required: true },
        { title: 'Village / Delivery Address (within 5 km of Jathigram)', type: 'SHORT_TEXT', required: true },
        { title: 'Requested Products & Quantities', type: 'PARAGRAPH', required: true },
        {
          title: 'Preferred Payment & Fulfillment',
          type: 'RADIO',
          required: true,
          options: ['Cash on Delivery (COD)', `UPI (${STORE_INFO.upiId})`, 'Store Pickup'],
        },
      ],
    },
    {
      id: 'retailer-onboarding',
      title: `${STORE_INFO.name} — Wholesale Retailer Application`,
      description:
        'Apply for wholesale grocery rates and retailer portal access from SHAJAHAN MINI SUPER STORE, Jathigram.',
      questions: [
        { title: 'Shop Name', type: 'SHORT_TEXT', required: true },
        { title: 'Owner Name', type: 'SHORT_TEXT', required: true },
        { title: 'Mobile Number', type: 'SHORT_TEXT', required: true },
        { title: 'Market / Village Address', type: 'SHORT_TEXT', required: true },
        {
          title: 'Wholesale Categories Needed',
          type: 'CHECKBOX',
          required: true,
          options: [
            'Staples & Grains (Rice/Dal/Atta)',
            'Cooking Oils & Ghee',
            'Tea, Biscuits & Snacks',
            'Spices & Salt',
            'Personal & Home Care',
          ],
        },
      ],
    },
  ];
}
