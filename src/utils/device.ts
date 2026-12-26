type DeviceInfo = Pick<
  Navigator,
  'userAgent' | 'platform' | 'maxTouchPoints'
> & {
  userAgentData?: { mobile?: boolean };
};

export function isMobileDevice(device: DeviceInfo = navigator): boolean {
  if (device.userAgentData?.mobile) return true;
  if (
    /Android|iPhone|iPad|iPod|Mobile|Tablet|IEMobile|Opera Mini|Kindle|Silk|PlayBook/i.test(
      device.userAgent
    )
  )
    return true;
  // iPadOS can identify itself as a Mac when requesting desktop websites.
  return (
    (device.platform === 'MacIntel' || /Macintosh/i.test(device.userAgent)) &&
    device.maxTouchPoints > 1
  );
}
