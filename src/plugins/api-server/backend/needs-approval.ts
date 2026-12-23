import { type APIServerConfig, AuthStrategy } from '../config';

const THIS_PC = ['127.0.0.1', '::1', '::ffff:127.0.0.1'];

// Whether to ask the user before giving a client a key. A client's name is no
// proof, as anyone can send one that was allowed before. Only programs on this
// PC may skip the question with it: they could read the settings file anyway.
// Browsers add an Origin to these requests, so websites are always asked about.
export const needsApproval = (
  config: Pick<APIServerConfig, 'authStrategy' | 'authorizedClients'>,
  id: string,
  address?: string,
  origin?: string,
) =>
  config.authStrategy !== AuthStrategy.NONE &&
  !(
    config.authorizedClients.includes(id) &&
    THIS_PC.includes(address ?? '') &&
    origin === undefined
  );
