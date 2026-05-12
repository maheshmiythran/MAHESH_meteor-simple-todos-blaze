import { Meteor } from "meteor/meteor";
import { Accounts } from "meteor/accounts-base";
import { TasksCollection } from "/imports/api/TasksCollection";
import "../imports/api/TasksPublications";
import "../imports/api/TasksMethods";

const SEED_USERNAME = "meteorite";
const SEED_PASSWORD = "password";

const SEED_TASKS = [
  { text: "First Task", category: "work" },
  { text: "Second Task", category: "personal" },
  { text: "Third Task", category: "urgent" },
  { text: "Fourth Task", category: "work" },
  { text: "Fifth Task", category: "personal" },
  { text: "Sixth Task", category: "urgent" },
  { text: "Seventh Task", category: "work" },
];

Meteor.startup(async () => {
  if (!(await Accounts.findUserByUsername(SEED_USERNAME))) {
    await Accounts.createUser({
      username: SEED_USERNAME,
      password: SEED_PASSWORD,
    });
  }

  const user = await Accounts.findUserByUsername(SEED_USERNAME);

  const tasksMissingOrder = await TasksCollection.find(
    { order: { $exists: false } },
    { sort: { createdAt: 1 } },
  ).fetchAsync();

  if (tasksMissingOrder.length > 0) {
    const maxOrderDoc = await TasksCollection.findOneAsync(
      {},
      { sort: { order: -1 } },
    );
    let nextOrder =
      maxOrderDoc && typeof maxOrderDoc.order === "number"
        ? maxOrderDoc.order + 1
        : 0;
    for (const t of tasksMissingOrder) {
      await TasksCollection.updateAsync(t._id, {
        $set: {
          order: nextOrder,
          category: t.category || "personal",
        },
      });
      nextOrder += 1;
    }
  }

  const missingCategory = await TasksCollection.find({
    category: { $exists: false },
  }).fetchAsync();

  for (const t of missingCategory) {
    await TasksCollection.updateAsync(t._id, {
      $set: { category: "personal" },
    });
  }

  if ((await TasksCollection.find().countAsync()) === 0) {
    for (const row of SEED_TASKS) {
      await Meteor.callAsync("tasks.insert", {
        text: row.text,
        category: row.category,
        createdAt: new Date(),
        userId: user._id,
      });
    }
  }
});
