export function resolveNewAddressDefault(input: {
  hasExistingAddress: boolean;
  requestedDefault: boolean;
}): boolean {
  return input.requestedDefault || !input.hasExistingAddress;
}

export function shouldPromoteDefaultAfterDelete(input: {
  deletedWasDefault: boolean;
  remainingCount: number;
}): boolean {
  return input.deletedWasDefault && input.remainingCount > 0;
}

export function canClearDefault(input: {
  existingIsDefault: boolean;
  requestedDefault: boolean | undefined;
}): boolean {
  return !(input.existingIsDefault && input.requestedDefault === false);
}
