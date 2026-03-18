import { cn } from '@/lib/utils';

type ConnectCardProps = {
  title: string;
  description: string;
  connected: boolean;
  href: string;
  accent: string;
};

export function ConnectCard({ title, description, connected, href, accent }: ConnectCardProps) {
  return (
    <div className="card connect-card">
      <div className="connect-card__content">
        <div>
          <p className="eyebrow">Connect</p>
          <h3>{title}</h3>
        </div>
        <span className={cn('status-pill', connected ? 'status-pill--connected' : 'status-pill--pending')}>
          {connected ? 'Connected' : 'Required'}
        </span>
      </div>
      <p className="muted">{description}</p>
      <a className="button" data-accent={accent} href={href}>
        {connected ? `Reconnect ${title}` : `Connect ${title}`}
      </a>
    </div>
  );
}
