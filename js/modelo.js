/* Modelo padrão do contrato de locação residencial.
   Variáveis entre chaves são preenchidas pelo programa. **texto** = negrito. */
const CONTRATO_TPL = `**CONTRATO DE LOCAÇÃO RESIDENCIAL**

Pelo presente instrumento particular, de um lado {locador}, doravante denominado(a) **LOCADOR(A)**; e, de outro lado, {locatario}, doravante denominado(a) **LOCATÁRIO(A)**{fiador_intro}, têm entre si justo e contratado o que segue, nos termos da Lei nº 8.245/1991 (Lei do Inquilinato) e do Código Civil.

**CLÁUSULA 1ª – DO OBJETO**
O LOCADOR dá em locação ao LOCATÁRIO a unidade residencial denominada {kitnet}, situada em {imovel_endereco}, destinada exclusivamente à moradia do LOCATÁRIO e de seus dependentes, até o limite de {pessoas} pessoa(s), recebida em bom estado de conservação e limpeza, conforme vistoria de entrada que integra este contrato.

**CLÁUSULA 2ª – DO PRAZO**
A locação é por prazo determinado de {prazo}, iniciando em {inicio} e terminando em {fim}, data em que o LOCATÁRIO deverá restituir o imóvel, independentemente de notificação ou aviso. Se, findo o prazo, o LOCATÁRIO permanecer no imóvel por mais de 30 (trinta) dias sem oposição do LOCADOR, a locação prorroga-se por prazo indeterminado, mantidas as demais cláusulas (art. 46, § 1º, da Lei nº 8.245/1991).

**CLÁUSULA 3ª – DO ALUGUEL E DO PAGAMENTO**
O aluguel mensal é de {valor} ({valor_ext}), a ser pago até o dia {dia} de cada mês, {pagamento_forma}. O comprovante de pagamento deve ser enviado ao LOCADOR.
§ 1º – O atraso no pagamento sujeita o LOCATÁRIO a multa de {multa}% (por cento) sobre o valor devido, juros de mora de 1% (um por cento) ao mês e correção monetária, calculados até o efetivo pagamento.
§ 2º – O aluguel será reajustado a cada 12 (doze) meses, {reajuste_texto}.

**CLÁUSULA 4ª – DOS ENCARGOS**
As despesas de consumo de água, energia elétrica, gás e internet, quando individualizadas ou rateadas entre as unidades, são de responsabilidade do LOCATÁRIO e deverão ser pagas nos respectivos vencimentos ou conforme o rateio informado pelo LOCADOR. O imposto predial (IPTU) e as despesas extraordinárias do imóvel são de responsabilidade do LOCADOR, salvo disposição em contrário por escrito.

**CLÁUSULA 5ª – DA GARANTIA**
{clausula_garantia}

**CLÁUSULA 6ª – DA CONSERVAÇÃO, DAS BENFEITORIAS E DO USO**
O LOCATÁRIO obriga-se a conservar o imóvel e a restituí-lo, ao final da locação, no estado em que o recebeu, ressalvado o desgaste natural pelo uso normal, respondendo pelos danos que causar. Qualquer obra, reforma ou alteração depende de autorização prévia e escrita do LOCADOR. As benfeitorias necessárias serão indenizáveis; as úteis somente se previamente autorizadas por escrito; e as voluptuárias não serão indenizadas, podendo ser retiradas desde que sem dano ao imóvel (arts. 35 e 36 da Lei nº 8.245/1991).
Parágrafo único – É vedado ao LOCATÁRIO sublocar, emprestar ou ceder o imóvel, total ou parcialmente, sem consentimento prévio e escrito do LOCADOR (art. 13 da Lei nº 8.245/1991), bem como exercer atividade comercial no imóvel ou perturbar o sossego dos demais moradores, devendo respeitar as normas de convivência e o horário de silêncio do local.

**CLÁUSULA 7ª – DA RESCISÃO ANTECIPADA**
Se o LOCATÁRIO devolver o imóvel antes do término do prazo, pagará multa equivalente a {multa_rescisoria} aluguel(is) vigente(s), reduzida proporcionalmente ao tempo de contrato já cumprido (art. 4º da Lei nº 8.245/1991). O descumprimento de qualquer obrigação deste contrato, em especial a falta de pagamento do aluguel e dos encargos, autoriza o LOCADOR a rescindir a locação e a promover a ação de despejo cabível.
Parágrafo único – Na locação por prazo indeterminado, o LOCATÁRIO poderá denunciá-la mediante aviso prévio por escrito de 30 (trinta) dias.

**CLÁUSULA 8ª – DA ENTREGA DO IMÓVEL E DA VISTORIA**
Ao final da locação, o LOCATÁRIO restituirá o imóvel livre de pessoas e bens, com as chaves e em condições de uso, mediante vistoria de saída comparada à vistoria de entrada. Os débitos de aluguel, encargos e reparos apurados serão pagos pelo LOCATÁRIO.

**CLÁUSULA 9ª – DA VENDA DO IMÓVEL**
Em caso de venda do imóvel durante a locação, o adquirente poderá denunciar o contrato, nos termos do art. 8º da Lei nº 8.245/1991, salvo se houver cláusula de vigência registrada na matrícula do imóvel. O LOCATÁRIO tem preferência para adquirir o imóvel em igualdade de condições, nos termos do art. 27 da mesma lei.

**CLÁUSULA 10ª – DOS DADOS PESSOAIS**
O LOCATÁRIO autoriza o LOCADOR a tratar seus dados pessoais (identificação, contato, documentos e histórico de pagamentos) exclusivamente para a execução deste contrato, a cobrança de valores e o cumprimento de obrigações legais, nos termos da Lei nº 13.709/2018 (LGPD).

**CLÁUSULA 11ª – DAS DISPOSIÇÕES FINAIS E DO FORO**
As partes concordam que este contrato pode ser assinado eletronicamente, inclusive pela plataforma gov.br. Fica eleito o foro da Comarca de {foro} para dirimir quaisquer questões decorrentes deste contrato.

E, por estarem justas e contratadas, as partes assinam este instrumento na presença de 2 (duas) testemunhas.

{local_data}.



______________________________________
**{nome_locador}** – LOCADOR(A)



______________________________________
**{nome_locatario}** – LOCATÁRIO(A)
{assinatura_fiador}


TESTEMUNHAS:

1) ______________________________   Nome: ____________________   CPF: ________________

2) ______________________________   Nome: ____________________   CPF: ________________
`;
