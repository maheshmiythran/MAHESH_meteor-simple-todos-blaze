import { Meteor } from "meteor/meteor";
import { check, Match } from "meteor/check";
import { TasksCollection } from "./TasksCollection";
import { TASK_CATEGORY_KEYS } from "./TasksConstants";

async function assertTaskOwnedByUser(taskId, userId) {
  const task = await TasksCollection.findOneAsync(taskId);
  if (!task || task.userId !== userId) {
    throw new Meteor.Error("not-authorized", "Task not found for this user.");
  }
}

Meteor.methods({
  async "tasks.insert"(doc) {
    check(doc, {
      text: String,
      createdAt: Date,
      category: Match.Optional(String),
      userId: Match.Optional(String),
    });

    let userId = this.userId;
    if (userId) {
      // Ignore any userId sent from the client; tasks always belong to the caller.
    } else if (doc.userId) {
      // Server-side seeding (e.g. Meteor.startup) may set userId when there is no login context.
      userId = doc.userId;
    } else {
      throw new Meteor.Error("not-authorized", "Must be logged in to insert tasks.");
    }

    const category = TASK_CATEGORY_KEYS.includes(doc.category)
      ? doc.category
      : "personal";

    const maxOrderDoc = await TasksCollection.findOneAsync(
      { userId },
      { sort: { order: -1 } },
    );
    const nextOrder = maxOrderDoc && typeof maxOrderDoc.order === "number"
      ? maxOrderDoc.order + 1
      : 0;

    const insertDoc = {
      text: doc.text.trim(),
      createdAt: doc.createdAt,
      userId,
      isChecked: false,
      category,
      order: nextOrder,
    };

    if (!insertDoc.text) {
      throw new Meteor.Error("invalid-task", "Task text cannot be empty.");
    }

    return TasksCollection.insertAsync(insertDoc);
  },

  async "tasks.toggleChecked"({ _id, isChecked }) {
    check(_id, String);
    check(isChecked, Boolean);

    if (!this.userId) {
      throw new Meteor.Error("not-authorized");
    }

    await assertTaskOwnedByUser(_id, this.userId);

    return TasksCollection.updateAsync(_id, {
      $set: { isChecked: !isChecked },
    });
  },

  async "tasks.delete"({ _id }) {
    check(_id, String);

    if (!this.userId) {
      throw new Meteor.Error("not-authorized");
    }

    await assertTaskOwnedByUser(_id, this.userId);

    return TasksCollection.removeAsync(_id);
  },

  /**
   * Sets contiguous `order` values (0..n-1) for the given task ids.
   * The client must send every task id for the current user, in the new order.
   */
  async "tasks.reorder"({ orderedIds }) {
    check(orderedIds, [String]);

    if (!this.userId) {
      throw new Meteor.Error("not-authorized");
    }

    const userId = this.userId;
    const tasks = await TasksCollection.find({ userId }).fetchAsync();
    const ownedIds = new Set(tasks.map((t) => t._id));

    if (orderedIds.length !== tasks.length) {
      throw new Meteor.Error(
        "invalid-order",
        "Reorder must include every task exactly once.",
      );
    }

    const seen = new Set();
    for (const id of orderedIds) {
      if (!ownedIds.has(id) || seen.has(id)) {
        throw new Meteor.Error("invalid-order", "Invalid task in reorder list.");
      }
      seen.add(id);
    }

    let index = 0;
    for (const id of orderedIds) {
      await TasksCollection.updateAsync(id, { $set: { order: index } });
      index += 1;
    }

    return true;
  },
});
