/* De onde e quando o cargo entra no painel. Quem protege é o servidor, em toda
   requisição (`api/services/restricaoDeAcesso.js`); aqui só se escolhe. */

const DIAS = [["Seg", 1], ["Ter", 2], ["Qua", 3], ["Qui", 4], ["Sex", 5], ["Sáb", 6], ["Dom", 0]];
const COMERCIAL = { dias: [1, 2, 3, 4, 5], inicio: "08:00", fim: "18:00" };

export function RestricaoDeAcesso({ horario, ips, aoMudar, desabilitado }) {
  const trocarDia = (d) => aoMudar({ horarioAcesso: { ...horario, dias: horario.dias.includes(d) ? horario.dias.filter((x) => x !== d) : [...horario.dias, d] } });
  return (
    <fieldset className="form-linhas restricao-acesso" disabled={desabilitado}>
      <legend>Quando e de onde entra</legend>
      <label className="form-marca">
        <input type="checkbox" checked={Boolean(horario)} onChange={(e) => aoMudar({ horarioAcesso: e.target.checked ? COMERCIAL : null })} />
        <span>Só em certos dias e horários<small>Fora deles a pessoa não entra, e quem já estava no painel sai. Horário de Brasília.</small></span>
      </label>
      {horario ? (
        <div className="restricao-acesso__horario">
          <div role="group" aria-label="Dias da semana">
            {DIAS.map(([rotulo, d]) => (
              <button key={d} type="button" className={`btn-secundario${horario.dias.includes(d) ? " is-ativo" : ""}`} aria-pressed={horario.dias.includes(d)} onClick={() => trocarDia(d)}>{rotulo}</button>
            ))}
          </div>
          <span>das <input type="time" aria-label="Início" required value={horario.inicio} onChange={(e) => aoMudar({ horarioAcesso: { ...horario, inicio: e.target.value } })} /> às <input type="time" aria-label="Fim" required value={horario.fim} onChange={(e) => aoMudar({ horarioAcesso: { ...horario, fim: e.target.value } })} /></span>
        </div>
      ) : null}
      <label>Só nestes endereços de rede (IP), um por linha
        <textarea rows={3} value={ips.join("\n")} onChange={(e) => aoMudar({ ipsPermitidos: e.target.value ? e.target.value.split("\n") : [] })} placeholder={"200.10.20.30\n200.10.20.0/24"} spellCheck={false} />
        <small>Em branco, entra de qualquer lugar. A internet de casa e a do celular costumam trocar de endereço; use só com IP fixo.</small>
      </label>
    </fieldset>
  );
}
