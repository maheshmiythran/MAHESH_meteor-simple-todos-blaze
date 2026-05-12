import { Meteor } from "meteor/meteor";
import { Template } from "meteor/templating";
import { ReactiveDict } from "meteor/reactive-dict";
import { Tracker } from "meteor/tracker";
import Sortable from "sortablejs";
import { TasksCollection } from "../api/TasksCollection";
import "/imports/api/TasksMethods";
import "./App.html";
import "./Task";
import "./Login.js";

const HIDE_COMPLETED_STRING = "hideCompleted";
const CATEGORY_FILTER_KEY = "categoryFilter";

const getUser = () => Meteor.user();
const isUserLoggedInChecker = () => Boolean(getUser());

Template.mainContainer.onCreated(function mainContainerOnCreated() {
  this.state = new ReactiveDict();
  this.state.set(CATEGORY_FILTER_KEY, "all");
  this.sortable = null;

  this.autorun(() => {
    if (Meteor.userId()) {
      Meteor.subscribe("tasks");
    }
  });
});

Template.mainContainer.onRendered(function mainContainerOnRendered() {
  const instance = this;

  this.autorun(() => {
    Meteor.userId();
    const hideCompleted = instance.state.get(HIDE_COMPLETED_STRING);
    const categoryFilter = instance.state.get(CATEGORY_FILTER_KEY) ?? "all";
    const canReorder =
      Boolean(Meteor.userId()) && !hideCompleted && categoryFilter === "all";

    Tracker.afterFlush(() => {
      const el = instance.find("#task-list");
      if (!el) {
        if (instance.sortable) {
          instance.sortable.destroy();
          instance.sortable = null;
        }
        return;
      }

      if (!instance.sortable) {
        instance.sortable = Sortable.create(el, {
          animation: 150,
          handle: ".drag-handle",
          disabled: !canReorder,
          onEnd: () => {
            const ids = [...el.querySelectorAll("[data-task-id]")].map((node) =>
              node.getAttribute("data-task-id"),
            );
            Meteor.callAsync("tasks.reorder", { orderedIds: ids }).catch((err) => {
              console.error(err);
            });
          },
        });
      } else {
        instance.sortable.option("disabled", !canReorder);
      }
    });
  });
});

Template.mainContainer.onDestroyed(function mainContainerOnDestroyed() {
  if (this.sortable) {
    this.sortable.destroy();
    this.sortable = null;
  }
});

Template.mainContainer.helpers({
  tasks() {
    if (!isUserLoggedInChecker()) {
      return [];
    }

    const instance = Template.instance();
    const hideCompleted = instance.state.get(HIDE_COMPLETED_STRING);
    const categoryFilter = instance.state.get(CATEGORY_FILTER_KEY) ?? "all";

    const hideCompletedFilter = { isChecked: { $ne: true } };
    const categoryFilterQuery =
      categoryFilter === "all" ? {} : { category: categoryFilter };

    const query = hideCompleted
      ? { ...hideCompletedFilter, ...categoryFilterQuery }
      : { ...categoryFilterQuery };

    return TasksCollection.find(query, {
      sort: { order: 1, createdAt: -1 },
    }).fetch();
  },
  hideCompleted() {
    return Template.instance().state.get(HIDE_COMPLETED_STRING);
  },
  incompleteCount() {
    let result = "";
    if (isUserLoggedInChecker()) {
      const incompleteTasksCount = TasksCollection.find({
        isChecked: { $ne: true },
      }).count();
      result = incompleteTasksCount ? `(${incompleteTasksCount})` : "";
    }
    return result;
  },
  isUserLoggedIn() {
    return isUserLoggedInChecker();
  },
  getUser() {
    return getUser();
  },
  reorderHint() {
    if (!isUserLoggedInChecker()) {
      return "";
    }
    const instance = Template.instance();
    if (instance.state.get(HIDE_COMPLETED_STRING)) {
      return 'Tip: choose "Show all" to drag and reorder every task.';
    }
    if ((instance.state.get(CATEGORY_FILTER_KEY) ?? "all") !== "all") {
      return 'Tip: choose "All categories" to drag the full list in one order.';
    }
    return "Drag the grip (⠿) to reorder tasks.";
  },
});

Template.mainContainer.events({
  "click #hide-completed-button"(event, instance) {
    event.preventDefault();
    const currentHideCompleted = instance.state.get(HIDE_COMPLETED_STRING);
    instance.state.set(HIDE_COMPLETED_STRING, !currentHideCompleted);
  },
  "change #category-filter"(event, instance) {
    instance.state.set(CATEGORY_FILTER_KEY, event.target.value);
  },
  "click .user"() {
    Meteor.logout();
  },
});

Template.form.events({
  "submit .task-form"(event) {
    event.preventDefault();
    const target = event.target;
    const text = target.text.value;
    const category = target.category.value;

    Meteor.callAsync("tasks.insert", {
      text,
      category,
      createdAt: new Date(),
    });

    target.text.value = "";
    target.category.value = "personal";
  },
});
