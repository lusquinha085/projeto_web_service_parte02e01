import { fetchComTimeout } from "../utils/http-client.js";

export async function enviarNotificacao(
  pedidoId: number,
  destino: string,
  correlationId: string
): Promise<boolean> {
  const notificationUrl = process.env.NOTIFICATION_URL;

  if (!notificationUrl) {
    return false;
  }

  try {
    const resposta = await fetchComTimeout(`${notificationUrl}/notificacoes`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-correlation-id": correlationId
      },
      body: JSON.stringify({
        pedidoId,
        destino,
        mensagem: `Pedido ${pedidoId} confirmado`
      })
    });

    return resposta.ok;
  } catch {
    return false;
  }
}