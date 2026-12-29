/** Id del campo «ganó» de un jugador; su carta en la mesa y su nombre en la lista lo marcan. */
export const winnerFieldId = (podId: string, playerId: string) => `pod-${podId}-${playerId}-win`;
