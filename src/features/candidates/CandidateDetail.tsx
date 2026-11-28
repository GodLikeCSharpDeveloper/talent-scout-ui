import { useState } from 'react';
import {
  CheckCheck,
  ExternalLink,
  MessageSquare,
  ShieldCheck,
  Sparkles,
  ThumbsDown,
  ThumbsUp,
  CalendarCheck,
} from 'lucide-react';
import {
  useCommand,
  useMessages,
  useProfile,
  useLinkedInConversation,
  useEnrollmentStatus,
} from '../../api/hooks';
import { Avatar, Badge, Button, Empty, ErrorState, Loading, Modal } from '../../components/ui';
import type { Campaign, Enrollment } from '../../domain/types';
import { formatDate, safeProfileUrl, statusLabels, screeningSummary } from '../../domain/pipeline';
import { CandidateActions } from './CandidateActions';
import { t } from '../../i18n';
export function CandidateDetail({
  enrollment: initial,
  campaign,
  onClose,
}: {
  enrollment: Enrollment;
  campaign: Campaign;
  onClose: () => void;
}) {
  const status = useEnrollmentStatus(initial.id);
  const e = { ...initial, ...status.data };
  const profile = useProfile(e.candidateId);
  const messages = useMessages(e.id);
  const [tab, setTab] = useState('profile');
  const [reason, setReason] = useState('');
  const [review, setReview] = useState<'Interested' | 'NotInterested'>('Interested');
  const command = useCommand(t('Candidate decision saved'));
  const url = profile.data && safeProfileUrl(profile.data.profileUrl);
  const conversation = useLinkedInConversation(e.id, true);
  const conversationUrl =
    conversation.data?.conversationUrl && safeProfileUrl(conversation.data.conversationUrl);
  const screening = screeningSummary(e, campaign);
  return (
    <Modal title={t('Candidate profile')} onClose={onClose} wide>
      <div className="profile-heading">
        <Avatar name={e.name} large />
        <div>
          <h2>{e.name}</h2>
          <p>{profile.data?.headline ?? campaign.jobTitle}</p>
          <span className="muted">{profile.data?.location}</span>
        </div>
        <Badge status={e.status} />
      </div>
      <div className="tabs detail-tabs">
        <button className={tab === 'profile' ? 'selected' : ''} onClick={() => setTab('profile')}>
          {t('Profile and assessment') + ' '}
        </button>
        <button className={tab === 'messages' ? 'selected' : ''} onClick={() => setTab('messages')}>
          <MessageSquare size={14} />
          {t('Conversation') + ' '}
        </button>
      </div>
      {tab === 'profile' ? (
        <div className="form-stack">
          <div className="assessment">
            <span className="eyebrow">
              <Sparkles size={14} />
              {t('TALENTSCOUT AI ASSESSMENT') + ' '}
            </span>
            <h3>
              {e.fitScore === null
                ? t('Profile awaiting assessment')
                : t('{{v0}}% fit score', { v0: Math.round(e.fitScore * 100) })}
            </h3>
            <p>{e.assessment ?? t('Assessment appears after the server screens this profile.')}</p>
            <div className="screening-rules">
              <h4>{t('Screening rules')}</h4>
              <p>
                {t('Minimum score')}: {Math.round(campaign.minimumFitScore * 100)}% ·{' '}
                {t(
                  screening.scorePass === null
                    ? 'Awaiting assessment'
                    : screening.scorePass
                      ? 'Meets score threshold'
                      : 'Below score threshold',
                )}
              </p>
              <p>
                {t('Mandatory requirements')}:{' '}
                {t(
                  screening.mandatory === 'confirmed'
                    ? 'Confirmed by AI'
                    : 'Not recorded separately for this assessment',
                )}
              </p>
              <p>
                {t(
                  e.status === 'Rejected' && screening.scorePass
                    ? 'The saved screening was rejected despite passing the current score threshold. Read the AI assessment for unmet requirements. Campaign settings may have changed since this assessment.'
                    : 'Passing requires both the minimum score and confirmation of all mandatory requirements by AI.',
                )}
              </p>
            </div>
          </div>
          {profile.isPending ? (
            <Loading />
          ) : profile.error ? (
            <ErrorState error={profile.error} />
          ) : (
            <div className="prose">
              <h3>{t('Experience') + ' '}</h3>
              <p>{profile.data?.experience || t('Experience not provided')}</p>
              {url && (
                <a className="text-link" href={url} target="_blank" rel="noreferrer">
                  {t('Open LinkedIn profile') + ' '}
                  <ExternalLink size={14} />
                </a>
              )}
              {!url && <p className="field-hint">{t('Profile URL not provided by LinkedIn.')}</p>}
            </div>
          )}
          <div className="decision-summary">
            <div>
              <ShieldCheck size={17} />
              <span>
                {t('First contact') + ' '}
                <Badge status={e.approvalStatus} />
              </span>
            </div>
            <div>
              <CalendarIcon />
              <span>
                {t('Invitation') + ' '}
                <Badge status={e.invitationApprovalStatus} />
              </span>
            </div>
          </div>
          <CandidateActions enrollment={e} campaign={campaign} />
          {e.status === 'InterviewBooked' && e.interviewStartsAt && (
            <div className="inline-note">
              <CalendarCheck size={17} />
              {t('Interview booked')}: {formatDate(e.interviewStartsAt, true)}
            </div>
          )}
          {e.status === 'NeedsReview' && campaign.status !== 'Stopped' && (
            <form
              className="review-form"
              onSubmit={(event) => {
                event.preventDefault();
                command.mutate({
                  path: `/api/enrollments/${e.id}/review`,
                  body: { decision: review, reason },
                });
              }}
            >
              <h3>{t('Recruiter decision') + ' '}</h3>
              <p>{t('AI marked this reply for manual review.') + ' '}</p>
              <div className="review-options">
                <Button
                  type="button"
                  variant={review === 'Interested' ? 'success' : 'secondary'}
                  onClick={() => setReview('Interested')}
                >
                  <ThumbsUp size={15} />
                  {t('Interested') + ' '}
                </Button>
                <Button
                  type="button"
                  variant={review === 'NotInterested' ? 'danger' : 'secondary'}
                  onClick={() => setReview('NotInterested')}
                >
                  <ThumbsDown size={15} />
                  {t('Not interested') + ' '}
                </Button>
              </div>
              <label>
                {t('Decision reason') + ' '}
                <textarea
                  required
                  maxLength={2000}
                  rows={3}
                  value={reason}
                  onChange={(event) => setReason(event.target.value)}
                  placeholder={t('Explain this decision for the campaign history')}
                />
              </label>
              <Button type="submit" disabled={command.isPending}>
                {t('Save decision') + ' '}
              </Button>
            </form>
          )}
        </div>
      ) : (
        <div className="message-list">
          {conversation.data?.connectionNote && (
            <div className="message outgoing">
              <div className="message-meta">
                <strong>{t('Connection note · AI')}</strong>
                <span>
                  {t(
                    conversation.data.connectionConfirmedAt
                      ? 'Connected'
                      : conversation.data.connectionRequestDelivery === 'Sent'
                        ? 'Request sent · awaiting acceptance'
                        : conversation.data.connectionRequestDelivery === 'Unknown' ||
                            conversation.data.connectionRequestDelivery === 'Sending'
                          ? 'Check delivery in LinkedIn'
                          : 'Queued',
                  )}
                </span>
              </div>
              <p>{conversation.data.connectionNote}</p>
            </div>
          )}
          {conversationUrl ? (
            <a className="text-link" href={conversationUrl} target="_blank" rel="noreferrer">
              {t('Open LinkedIn conversation')}
              <ExternalLink size={14} />
            </a>
          ) : (
            <p className="field-hint">{t('No LinkedIn conversation link is available yet.')}</p>
          )}
          {conversation.error && (
            <ErrorState error={conversation.error} retry={() => void conversation.refetch()} />
          )}
          {messages.isPending ? (
            <Loading />
          ) : messages.error ? (
            <ErrorState error={messages.error} />
          ) : !messages.data?.length ? (
            conversation.data?.connectionNote ? null : (
              <Empty
                title={t('Conversation not started')}
                text={t('Messages and reply analysis appear after first contact.')}
              />
            )
          ) : (
            [...messages.data]
              .filter(
                (m) => !(m.kind === 'Initial' && m.content === conversation.data?.connectionNote),
              )
              .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
              .map((m) => (
                <div
                  key={m.id}
                  className={`message ${m.kind === 'Reply' ? 'incoming' : 'outgoing'}`}
                >
                  <div className="message-meta">
                    <strong>
                      {m.kind === 'Reply'
                        ? e.name
                        : m.kind === 'Manual'
                          ? t('You · LinkedIn')
                          : 'TalentScout · AI'}
                    </strong>
                    <span>{formatDate(m.createdAt, true)}</span>
                  </div>
                  <p>{m.isDeleted ? t('Message deleted') : m.content}</p>
                  <div className="message-meta">
                    <span>{t(statusLabels[m.delivery] ?? m.delivery)}</span>
                    {m.isEdited && !m.isDeleted && <span>{t('Edited')}</span>}
                    {m.confidence !== null && (
                      <span>
                        {t('AI confidence:') + ' '}
                        {Math.round(m.confidence * 100)}%
                      </span>
                    )}
                  </div>
                  {m.analysis && (
                    <div className="message-analysis">
                      <Sparkles size={13} />
                      {m.analysis}
                    </div>
                  )}
                </div>
              ))
          )}
        </div>
      )}
    </Modal>
  );
}
function CalendarIcon() {
  return <CheckCheck size={17} />;
}
