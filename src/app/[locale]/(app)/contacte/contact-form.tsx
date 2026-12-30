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

type ContactKey = Parameters<ReturnType<typeof useTranslations<'contact'>>>[0];

const REASON_SUBJECT_KEY: Record<ReportReason, ContactKey> = {
  contact: 'subjectSpace',
  unavailable: 'subjectUnavailable',
  wrongdata: 'subjectWrongData',
  report: 'subjectAbuse',
  claim: 'subjectClaim',
};

const TYPE_SUBJECT_KEY: Record<ContactType, ContactKey> = {
  space: 'subjectSpace',
  bug: 'subjectWrongData',
  suggestion: 'subjectSuggestion',
  question: 'subjectQuestion',
  other: 'subjectOther',
};

const REASON_TEMPLATE_KEY: Record<ReportReason, ContactKey> = {
  contact: 'spaceMessageTemplate',
  unavailable: 'reportUnavailableTemplate',
  wrongdata: 'reportWrongDataTemplate',
  report: 'reportAbuseTemplate',
  claim: 'reportClaimTemplate',
};

const PLACEHOLDER_KEY: Record<ContactType, ContactKey> = {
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
  const subjectRef = useRef<HTMLInputElement>(null);
  const messageRef = useRef<HTMLTextAreaElement>(null);
  const lastAutoSubjectRef = useRef<string>('');
  const lastAutoMessageRef = useRef<string>('');
  const [userLoaded, setUserLoaded] = useState(false);

  const getSubjectForType = useCallback(
    (type: ContactType): string => {
      if (!isSpaceContact) return '';
      const values = { title: spaceTitle ?? '' };
      if (reportReason && type === REASON_TYPE[reportReason]) {
        return t(REASON_SUBJECT_KEY[reportReason], values);
      }
      return t(TYPE_SUBJECT_KEY[type], values);
    },
    [isSpaceContact, reportReason, spaceTitle, t],
  );

  const getMessageForType = useCallback(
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
    if (!isSpaceContact) return;
    if (subjectRef.current && !subjectRef.current.value) {
      const subject = getSubjectForType(initialType);
      subjectRef.current.value = subject;
      lastAutoSubjectRef.current = subject;
    }
    if (messageRef.current && !messageRef.current.value) {
      const message = getMessageForType(initialType);
      messageRef.current.value = message;
      lastAutoMessageRef.current = message;
    }
  }, [isSpaceContact, initialType, getSubjectForType, getMessageForType]);

  function handleTypeChange(type: ContactType) {
    setSelectedType(type);
    if (!isSpaceContact) return;

    if (subjectRef.current) {
      const curSubj = subjectRef.current.value;
      if (curSubj === '' || curSubj === lastAutoSubjectRef.current) {
        const nextSubject = getSubjectForType(type);
        subjectRef.current.value = nextSubject;
        lastAutoSubjectRef.current = nextSubject;
      }
    }

    if (messageRef.current) {
      const curMsg = messageRef.current.value;
      if (curMsg === '' || curMsg === lastAutoMessageRef.current) {
        const nextMessage = getMessageForType(type);
        messageRef.current.value = nextMessage;
        lastAutoMessageRef.current = nextMessage;
      }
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
              <span>{t(`type${type.charAt(0).toUpperCase() + type.slice(1)}` as ContactKey)}</span>
            </label>
          ))}
        </div>
      </div>

      <label className="field">
        <span className="field__label">{t('fieldSubject')} *</span>
        <input
          ref={subjectRef}
          name="subject"
          type="text"
          className="field__input"
          required
          maxLength={200}
          placeholder={t('fieldSubjectPlaceholder')}
        />
      </label>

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
