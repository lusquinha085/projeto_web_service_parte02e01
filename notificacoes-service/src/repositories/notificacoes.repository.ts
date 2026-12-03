import { prisma } from "../lib/prisma.js";

export class NotificacoesRepository {
  async criar(dados: { pedidoId: number; destino: string; mensagem: string }) {
    return prisma.notificacao.create({
      data: {
        pedidoId: dados.pedidoId,
        destino: dados.destino,
        mensagem: dados.mensagem,
        status: "enviada"
      }
    });
  }

  async listar() {
    return prisma.notificacao.findMany({
      orderBy: { id: "asc" }
    });
  }

  async buscarPorId(id: number) {
    return prisma.notificacao.findUnique({
      where: { id }
    });
  }
}