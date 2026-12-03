import { ReservaEstoqueResponse } from "../types/pedido.types.js";
import { AppError } from "../errors/app.error.js";
import { fetchComTimeout } from "../utils/http-client.js";

export async function reservarEstoque(
  produtoId: number,
  quantidade: number,
  correlationId: string
): Promise<ReservaEstoqueResponse> {
  const catalogUrl = process.env.CATALOG_URL;

  if (!catalogUrl) {
    throw new AppError("Variável CATALOG_URL não configurada", 500, "ERRO_CONFIGURACAO");
  }

  try {
    const resposta = await fetchComTimeout(`${catalogUrl}/produtos/${produtoId}/reservas`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-correlation-id": correlationId
      },
      body: JSON.stringify({ quantidade })
    });

    const dados = await resposta.json();

    if (!resposta.ok) {
      throw new AppError(
        dados.mensagem || "Falha ao processar reserva no catálogo",
        resposta.status,
        dados.codigo || "ERRO_CATALOGO"
      );
    }

    return dados as ReservaEstoqueResponse;
  } catch (error: any) {
    if (error instanceof AppError) {
      throw error;
    }
    if (error?.name === "AbortError") {
      throw new AppError("Serviço dependente demorou para responder", 504, "GATEWAY_TIMEOUT");
    }
    throw new AppError("Serviço dependente indisponível", 502, "BAD_GATEWAY");
  }
}