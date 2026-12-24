export type Output = Pick<MediaDeviceInfo, 'deviceId' | 'groupId' | 'label'>;

/** Windows can choose another default device a moment before the old one is gone */
const REMEMBER_MS = 3000;

const isReal = ({ deviceId }: Output) =>
  !['', 'default', 'communications'].includes(deviceId);

/** The device that a sink plays on. "Default" stands for one of the others. */
export const findOutput = (sinkId: unknown, outputs: Output[]) => {
  const real = outputs.filter(isReal);
  if (sinkId !== '' && sinkId !== 'default') {
    return real.find(({ deviceId }) => deviceId === sinkId);
  }
  const standard = outputs.find(({ deviceId }) => deviceId === 'default');
  const same = real.filter(({ groupId }) => groupId === standard?.groupId);
  // One sound card can have several outputs. The name is "Default - Speakers"
  return same.find(({ label }) => standard?.label.endsWith(label)) ?? same[0];
};

/** Finds out if the device in use is gone, and nothing new came instead */
export const watchOutputs = (outputs: Output[]) => {
  const usedAt = new Map<string, number>();
  let addedAt = -Infinity;

  return {
    /** When the devices change, before anything reacts to it */
    noteUse(sinkId: unknown, now: number) {
      const used = findOutput(sinkId, outputs);
      if (used) usedAt.set(used.deviceId, now);
    },

    isUnplugged(current: Output[], now: number) {
      const has = (list: Output[], id: string) =>
        list.some(({ deviceId }) => deviceId === id);

      if (current.some((o) => isReal(o) && !has(outputs, o.deviceId))) {
        addedAt = now;
      }
      outputs = current;

      let isGone = false;
      for (const [id, time] of usedAt) {
        const gone = !has(current, id);
        const isRecent = now - time <= REMEMBER_MS;
        if (gone || !isRecent) usedAt.delete(id);
        isGone ||= gone && isRecent;
      }
      return isGone && now - addedAt > REMEMBER_MS;
    },
  };
};
