// Categories reference the same canonical PARTS, never duplicate inventory.
export const BUILD_CATEGORIES=Object.freeze({
 'Casas':{'Fundações':['foundation'],'Paredes':['wall'],'Portas e janelas':['door','window'],'Estrutura e andares':['column','beam','floor','stairs','step'],'Telhados':['roof','slopeRoof'],'Mobília':['bench','table','chest','planter']},
 'Celeiros':{'Bases':['foundation'],'Estruturas':['column','beam','wall'],'Entradas':['door','window'],'Pisos e telhados':['floor','roof','slopeRoof'],'Equipamentos':['trough','chest']},
 'Armazéns':{'Bases':['foundation'],'Paredes e entradas':['wall','door','window'],'Estruturas':['column','beam','floor','stairs'],'Cobertura':['roof','slopeRoof'],'Armazenamento':['warehouseSign','chest','table']},
 'Cercas e recintos':{'Cercas e entradas':['fence','door'],'Alimentação':['trough'],'Estruturas':['column','foundation','roof']},
 'Pontes':{'Apoios':['pier','column','beam'],'Tablados':['bridge','floor','step'],'Proteção':['rail','fence']},
 'Estradas':{'Terra e cascalho':[],'Pedra':[],'Remoção':[]},
 'Terreno':{'Pintura':[],'Relevo':[]},
 'Decorações':{'Jardim':['planter','bench'],'Mobília':['table','chest'],'Acabamento':['window']}
});
export const catalogIds=(category,sub='Todas')=>category==='Todos'||category==='Favoritos'?null:[...new Set(sub==='Todas'?Object.values(BUILD_CATEGORIES[category]??{}).flat():BUILD_CATEGORIES[category]?.[sub]??[])];
