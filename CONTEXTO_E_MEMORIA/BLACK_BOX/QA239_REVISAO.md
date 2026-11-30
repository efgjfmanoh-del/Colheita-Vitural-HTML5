# QA239 — revisão de integridade

Limite da ponte Android 64 KiB: redução progressiva de snapshots e sinalização de truncamento; marcador mantém dados e contexto dos eventos recentes quando couber. Exportação nativa deduplica amostras web por sessão e relógio. Trilha registra ações do núcleo de progressão (resultado lógico, confirmação separada de persistência), toques e diferenças escalares por recurso/estoque. Amostragem de mundo limitada a uma janela de 2 s. Não é replay determinístico, nem prova causal de anomalias. Novo commit exige regressão completa; sem alteração do formato do save.
