# Звуки Lost Signal

Сборка обращается к бесплатным записям из Roblox Creator Store по идентификаторам. Копии аудиофайлов в репозитории отсутствуют.

| Событие | Запись | Автор |
| --- | --- | --- |
| P-9 | [Pistol Single Shots 5](https://create.roblox.com/store/asset/9117402631) | ProSoundEffects |
| V-24 | [Rifle Single Shots 3](https://create.roblox.com/store/asset/9118173988) | ProSoundEffects |
| AR-7 | [Assault Rifle 1](https://create.roblox.com/store/asset/9113198012) | ProSoundEffects |
| M-12 | [Rifle Single Shots 8](https://create.roblox.com/store/asset/9118174539) | ProSoundEffects |
| Извлечение магазина | [Ammo Magazine 3](https://create.roblox.com/store/asset/9113104337) | ProSoundEffects |
| Установка магазина | [Ammo Magazine 2](https://create.roblox.com/store/asset/9113104208) | ProSoundEffects |
| Подъём оружия | [Ammo Magazine 2](https://create.roblox.com/store/asset/9113104517) | ProSoundEffects |
| Затвор | [Gun Slide Pull 1](https://create.roblox.com/store/asset/18806264380) и [Gun Slide Release 1](https://create.roblox.com/store/asset/18806295412) | CBE_Simon |
| Гильза | [Bullet Casings Drop 4](https://create.roblox.com/store/asset/9113630798) | ProSoundEffects |
| Низкий заряд и маяк самописца | [Electronic Blips](https://create.roblox.com/store/asset/9125531715) | ProSoundEffects |
| FPV | [Drone Flying Sound Effect](https://create.roblox.com/store/asset/114037851906101) | chaovnhil |

Взрыв и ветер используют встроенные записи Roblox. Чужой FPV звучит из точки расположения корпуса, высота тона меняется вместе с оборотами. Сигнал разряда включается на последних восьми секундах, в последние три секунды звучит чаще. У моторов пилота есть запасной звук на случай недоступности основной записи.

Файл `src/client/weaponAudio.ts` задаёт отрезок, громкость, высоту тона и число одновременно звучащих копий каждого эффекта. У стрелка выстрел идёт прямо в микшер. Для других игроков источник расположен в точке выстрела. Звук гильзы слышен только стрелку. Сервер определяет начало и длительность перезарядки. В `src/client/handling.ts` заданы общие моменты движения рук, магазина и затвора.

Проверка `npm run test:studio` использует AudioAnalyzer без подключения к динамикам. Перед публикацией проверь доступность записей в опубликованной приватной версии, баланс с моторами и разборчивость звука на телефоне и в наушниках.
