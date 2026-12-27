import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { JoinCodeForm } from '@/features/player/components/JoinCodeForm';
import { JoinScanStub } from '@/features/player/components/JoinScanStub';
import { JoinTicket } from '@/features/player/components/JoinTicket';
import { CODE_LENGTH } from '@/features/player/joinCode';
import { noop } from '@/features/showcase/sections/noop';

/** La entrada para unirse, sin inscribir a nadie: al escribir, el jugador avanza hacia la mesa. */
export function JoinPreview() {
  const { t } = useTranslation();
  const [code, setCode] = useState('K7Q');
  const [invalid, setInvalid] = useState<string>();
  return (
    <JoinTicket
      title={t('app.join.title')}
      description={t('app.join.manualDescription')}
      player={{ nickname: 'Ana' }}
      steps={code.length}
      stub={<JoinScanStub onScan={noop} />}
    >
      <JoinCodeForm
        code={code}
        onCode={(next) => {
          setCode(next);
          setInvalid(undefined);
        }}
        invalid={invalid}
        onSubmit={() =>
          setInvalid(code.length < CODE_LENGTH ? t('app.join.codeLength') : undefined)
        }
        onLink={noop}
      />
    </JoinTicket>
  );
}
