'use client';

import { useActionState, useCallback, useEffect, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import { Icon } from '@/components/ui/icon';
import { createClient } from '@/lib/supabase/client';
import { submitContactAction } from './actions';
import type { ContactState } from './actions';

const TYPES = ['space', 'bug', 'suggestion', 'question', 'other'] as const;
type ContactType = (typeof TYPES)[number];

type ReportReason = 'contact' | 'unavailable' | 'wrongdata' | 'report' | 'claim';

const REASON_TYPE: Record<ReportReason, ContactType> = {
  contact: 'space',
  unavailable: 'bug',
  wrongdata: 'bug',
  report: 'other',
  claim: 'space',
};

const REASON_TEMPLATE_KEY: Record<ReportReason, Parameters<ReturnType<typeof useTranslations<'contact'>>>[0]> = {
  contact: 'spaceMessageTemplate',
  unavailable: 'reportUnavailableTemplate',
  wrongdata: 'reportWrongDataTemplate',
  report: 'reportAbuseTemplate',
  claim: 'reportClaimTemplate',
};

const PLACEHOLDER_KEY: Record<ContactType, Parameters<ReturnType<typeof useTranslations<'contact'>>>[0]> = {
  space: 'placeholderSpace',
  bug: 'placeholderBug',
  suggestion: 'placeholderSuggestion',
  question: 'placeholderQuestion',
  other: 'placeholderOther',
};

interface ContactFormProps {
  spaceTitle?: string;
  spaceAddress?: string;
  spaceUrl?: string;
  reason?: string;
}

export function ContactForm({ spaceTitle, spaceAddress, spaceUrl, reason }: ContactFormProps) {
  const t = useTranslations('contact');
  const [state, formAction, isPending] = useActionState<ContactState, FormData>(
    submitContactAction,
    null,
  );

  const isSpaceContact = Boolean(spaceTitle);
  const reportReason = reason && reason in REASON_TYPE ? (reason as ReportReason) : null;
  const initialType: ContactType = reportReason
    ? REASON_TYPE[reportReason]
    : isSpaceContact
      ? 'space'
      : 'question';

  const [selectedType, setSelectedType] = useState<ContactType>(initialType);
  const nameRef = useRef<HTMLInputElement>(null);
  const emailRef = useRef<HTMLInputElement>(null);
  const messageRef = useRef<HTMLTextAreaElement>(null);
  const lastAutoTemplateRef = useRef<string>('');
  const [userLoaded, setUserLoaded] = useState(false);

  const getTemplateForType = useCallback(
    (type: ContactType): string => {
      if (!isSpaceContact) return '';
      const values = {
        title: spaceTitle ?? '',
        address: spaceAddress ?? spaceTitle ?? '',
        url: spaceUrl ?? '',
      };
      if (reportReason && type === REASON_TYPE[reportReason]) {
        return t(REASON_TEMPLATE_KEY[reportReason], values);
      }
      switch (type) {
        case 'space':
          return t('spaceMessageTemplate', values);
        case 'bug':
          return t('reportWrongDataTemplate', values);
        case 'suggestion':
          return t('spaceSuggestionTemplate', values);
        case 'question':
          return t('spaceQuestionTemplate', values);
        case 'other':
          return t('spaceOtherTemplate', values);
      }
    },
    [isSpaceContact, reportReason, spaceTitle, spaceAddress, spaceUrl, t],
  );

  useEffect(() => {
    async function loadUser() {
      const supabase = createClient();
      try {
        const { data } = await supabase.auth.getUser();
        const user = data?.user;
        if (user) {
          if (nameRef.current && !nameRef.current.value) {
            nameRef.current.value =
              user.user_metadata?.full_name ?? user.user_metadata?.name ?? '';
          }
          if (emailRef.current && !emailRef.current.value) {
            emailRef.current.value = user.email ?? '';
          }
        }
      } catch (error) {
        console.error('Failed to load user:', error);
      } finally {
        setUserLoaded(true);
      }
    }
    loadUser();
  }, []);

  useEffect(() => {
    if (!isSpaceContact || !messageRef.current) return;
    if (!messageRef.current.value) {
      const template = getTemplateForType(initialType);
      messageRef.current.value = template;
      lastAutoTemplateRef.current = template;
    }
  }, [isSpaceContact, initialType, getTemplateForType]);

  function handleTypeChange(type: ContactType) {
    setSelectedType(type);
    if (!messageRef.current) return;
    const currentValue = messageRef.current.value;
    const isUnedited =
      currentValue === '' || currentValue === lastAutoTemplateRef.current;
    if (isSpaceContact && isUnedited) {
      const nextTemplate = getTemplateForType(type);
      messageRef.current.value = nextTemplate;
      lastAutoTemplateRef.current = nextTemplate;
    }
  }

  if (state?.ok) {
    return (
      <div className="contact-success">
        <Icon name="check" size={40} />
        <h2>{t('successTitle')}</h2>
        <p>{t('successBody')}</p>
      </div>
    );
  }

  return (
    <form action={formAction} className="contact-form">
      {state && !state.ok && (
        <div className="form-error">{t('errorSubmit')}</div>
      )}

      <label className="field">
        <span className="field__label">{t('fieldName')} *</span>
        <input
          ref={nameRef}
          name="name"
          type="text"
          className="field__input"
          required
          maxLength={100}
          autoComplete="name"
        />
      </label>

      <label className="field">
        <span className="field__label">{t('fieldEmail')} *</span>
        <input
          ref={emailRef}
          name="email"
          type="email"
          className="field__input"
          required
          maxLength={200}
          autoComplete="email"
        />
      </label>

      <div className="field">
        <span className="field__label">{t('fieldType')} *</span>
        <div className="contact-type-picker">
          {TYPES.map((type) => (
            <label key={type} className="contact-type-option">
              <input
                type="radio"
                name="type"
                value={type}
                required
                checked={selectedType === type}
                onChange={() => handleTypeChange(type)}
              />
              <span>{t(`type${type.charAt(0).toUpperCase() + type.slice(1)}` as Parameters<typeof t>[0])}</span>
            </label>
          ))}
        </div>
      </div>

      <label className="field">
        <span className="field__label">{t('fieldMessage')} *</span>
        <textarea
          ref={messageRef}
          name="message"
          className="field__input field__textarea"
          required
          minLength={10}
          maxLength={5000}
          rows={6}
          placeholder={t(PLACEHOLDER_KEY[selectedType])}
        />
      </label>

      <button type="submit" className="btn-primary contact-submit" disabled={isPending || !userLoaded}>
        {isPending ? t('submitting') : t('submit')}
      </button>
    </form>
  );
}
