import { NotificacoesRepository } from "../repositories/notificacoes.repository.js";

const repository = new NotificacoesRepository();

export class NotificacoesService {
  async registrar(dados: { pedidoId: number; destino: string; mensagem: string }, correlationId: string) {
    const notificacao = await repository.criar(dados);

    console.log(
      JSON.stringify({
        service: "notificacoes",
        correlationId,
        action: "registrar_notificacao",
        pedidoId: dados.pedidoId,
        status: "sucesso"
      })
    );

    return notificacao;
  }

  async listarTodas() {
    return repository.listar();
  }

  async buscarPorId(id: number) {
    return repository.buscarPorId(id);
  }
}