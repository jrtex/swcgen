import { href } from '../router';

export default function NotFound() {
  return (
    <div className="panel mx-auto max-w-md p-6 text-center">
      <p className="mb-4">That character doesn't exist on this device.</p>
      <a className="btn btn-primary" href={href.roster()}>
        Back to roster
      </a>
    </div>
  );
}
