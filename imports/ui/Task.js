import { Meteor } from "meteor/meteor";
import { Template } from "meteor/templating";
import { TASK_CATEGORY_LABELS } from "../api/TasksConstants";
import "/imports/api/TasksMethods";
import "./Task.html";

Template.task.helpers({
  categoryLabel() {
    return TASK_CATEGORY_LABELS[this.category] || this.category || "Personal";
  },
});

Template.task.events({
  "click .toggle-checked"() {
    const taskID = this._id;
    const checkedValue = Boolean(this.isChecked);
    Meteor.callAsync("tasks.toggleChecked", {
      _id: taskID,
      isChecked: checkedValue,
    });
  },
  "click .delete"() {
    const taskID = this._id;
    Meteor.callAsync("tasks.delete", { _id: taskID });
  },
});
