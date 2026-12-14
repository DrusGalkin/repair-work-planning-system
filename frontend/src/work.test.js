import { test } from 'node:test';
import assert from 'node:assert/strict';
import { taskMetrics, filterTasks, workScopes, workStages } from './work.js';
import { normalizeTask } from './data.js';
const tasks = [
  {id:1,title:'Плитка',assignee:'Иван',assignee_id:4,room:'Кухня',stage:'Отделка',priority:'high',status:'review',progress:100,cost:900,end_date:'2026-11-29'},
  {id:2,title:'Окраска',assignee:'Иван',assignee_id:4,stage:'Отделка',status:'done',progress:100,cost:100,end_date:'2026-11-01'},
  {id:3,title:'Кабель',assignee:'Илья',assignee_id:5,stage:'Электрика',priority:'low',status:'active',progress:20,cost:0,end_date:'2026-12-01'},
];
test('готовность по стоимости, ожидающая приёмка и просрочка считаются отдельно', () => {
  const result=taskMetrics(tasks,'2026-11-30');
  assert.equal(result.average,73); assert.equal(result.weighted,100);
  assert.deepEqual(result.overdue.map(t=>t.id),[1]);
  assert.equal(result.workers.length,2); assert.equal(result.workers[0].overdue,1);
  assert.equal(taskMetrics([]).weighted,null); assert.equal(taskMetrics([]).average,0);
});
test('фильтры ограничивают исполнителя, помещение, направление и просрочку', () => {
  assert.deepEqual(filterTasks(tasks,{mine:true,userId:5}).map(t=>t.id),[3]);
  assert.deepEqual(filterTasks(tasks,{query:' кухня ',priority:'high'}).map(t=>t.id),[1]);
  assert.deepEqual(filterTasks(tasks,{query:'кт-2'}).map(t=>t.id),[2]);
  assert.deepEqual(filterTasks(tasks,{late:true,today:'2026-11-30'}).map(t=>t.id),[1]);
  assert.deepEqual(filterTasks(tasks,{stage:'Электрика',priority:'high'}),[]);
});
test('справочник направлений и форма задачи используют единый набор', () => {
  assert.equal(workStages.length,8); assert.equal(new Set(workStages).size,8);
  assert.ok(workScopes.every(([name,scope,acceptance])=>name&&scope&&acceptance));
  assert.equal(normalizeTask({stage:'Инженерия',title:'Электрика и слаботочные сети'}).stage,'Электромонтаж');
  assert.equal(normalizeTask({stage:'Комплектация',title:'Финальная приёмка'}).stage,'Уборка и сдача');
  assert.equal(normalizeTask({stage:'Особые работы',title:'Осмотр'}).stage,'Особые работы');
});
